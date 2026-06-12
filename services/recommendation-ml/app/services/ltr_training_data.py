"""Training data builder for LightGBM Ranker.

Constructs (features, label, group) tuples from user interaction history:
  - Positive examples: items the user interacted with (label = 1 or 2 by type)
  - Negative examples: items the user did NOT interact with (label = 0)

Features match FEATURE_NAMES in ltr_reranker.py.
"""

import logging
import random

import numpy as np
import pandas as pd

from app.models.ltr_reranker import FEATURE_NAMES
from app.services.association_service import get_frequently_bought_together
from app.services.embedding_service import find_similar_products
from app.services.trending_service import compute_item_popularity_map
from app.utils.db import execute_query

logger = logging.getLogger(__name__)

# Label mapping matches settings.ltr_label_gain order:
#   0 = irrelevant (no interaction)
#   1 = viewed / added to cart
#   2 = purchased
LABEL_PURCHASE = 2
LABEL_VIEW_CART = 1
LABEL_NEGATIVE = 0


def _load_user_interactions() -> pd.DataFrame:
    """Load user interactions with interaction type derived from weight."""
    rows = execute_query(
        """
        SELECT user_id::text AS user_id,
               product_id::text AS product_id,
               interaction_type,
               interaction_weight,
               created_at
        FROM user_interactions
        WHERE interaction_weight > 0
        ORDER BY user_id, created_at
        """
    )
    if not rows:
        return pd.DataFrame()
    return pd.DataFrame(rows)


def _load_product_categories() -> dict[str, str]:
    """Map product_id -> category_id."""
    rows = execute_query(
        """
        SELECT product_id::text AS product_id,
               category_id::text AS category_id
        FROM product_embeddings
        WHERE category_id IS NOT NULL
        """
    )
    return {str(r["product_id"]): str(r["category_id"]) for r in rows}


def _compute_collab_scores(user_id: str, item_ids: list[str]) -> dict[str, float]:
    """Call SASRec to get collaborative scores for candidate items."""
    from app.main import prediction_service  # lazy import to avoid cycles

    # Request more than we need to find our items; SASRec filters already-viewed
    preds = prediction_service.get_predictions(user_id, limit=500)
    wanted = set(item_ids)
    scores = {}
    for p in preds:
        pid = str(p["product_id"])
        if pid in wanted:
            scores[pid] = float(p["score"])
    return scores


def _compute_content_scores(
    recent_viewed_ids: list[str],
    item_ids: list[str],
    top_k: int = 50,
) -> dict[str, float]:
    """Aggregate content-based similarity from recent viewed items."""
    wanted = set(item_ids)
    scores: dict[str, float] = {}
    for viewed_id in recent_viewed_ids[:3]:
        similar = find_similar_products(viewed_id, top_k=top_k)
        for item in similar:
            pid = str(item["productId"])
            if pid in wanted:
                scores[pid] = max(scores.get(pid, 0.0), float(item.get("similarity", 0.0)))
    return scores


def _compute_association_scores(
    purchased_ids: list[str],
    item_ids: list[str],
    top_k: int = 50,
) -> dict[str, float]:
    """Aggregate co-purchase association scores from purchased items."""
    wanted = set(item_ids)
    scores: dict[str, float] = {}
    for pid_source in purchased_ids[:5]:
        assoc = get_frequently_bought_together(pid_source, limit=top_k)
        for a in assoc:
            pid = str(a["productId"])
            if pid in wanted:
                scores[pid] = max(scores.get(pid, 0.0), float(a.get("score", 0.0)))
    return scores


def _normalize_dict(d: dict[str, float]) -> dict[str, float]:
    if not d:
        return {}
    values = list(d.values())
    mn, mx = min(values), max(values)
    rng = mx - mn
    if rng <= 0:
        return {k: 1.0 for k in d}
    return {k: (v - mn) / rng for k, v in d.items()}


def build_training_data(
    neg_pos_ratio: int = 4,
    max_candidates_per_user: int = 80,
) -> tuple[np.ndarray, np.ndarray, list[int]]:
    """Build LightGBM training data from interaction history.

    For each user:
      - Positives: real interactions (labels 1 or 2)
      - Negatives: randomly sampled products not interacted with (label 0)
      - Features: collab_score, content_score, association_score,
        num_sources_hit, item_popularity, user_interaction_count,
        is_same_category_as_recent

    Args:
        neg_pos_ratio: Number of negative samples per positive.
        max_candidates_per_user: Cap on total candidates per user group.

    Returns:
        X (n_samples, n_features), y (n_samples,), groups (list of group sizes).
    """
    df = _load_user_interactions()
    if df.empty:
        raise ValueError("No user interactions found — cannot train LTR")

    product_cat = _load_product_categories()
    all_product_ids = list(product_cat.keys())
    item_popularity = compute_item_popularity_map()

    rng = random.Random(42)

    X_rows: list[list[float]] = []
    y: list[int] = []
    groups: list[int] = []

    user_groups = df.groupby("user_id")
    logger.info("Building LTR training data for %d users", user_groups.ngroups)

    for user_id, user_df in user_groups:
        user_df = user_df.sort_values("created_at")
        interaction_count = len(user_df)

        purchased = user_df[user_df["interaction_type"] == "PURCHASE"]["product_id"].tolist()
        viewed = user_df[user_df["interaction_type"].isin(["VIEW", "ADD_TO_CART"])]["product_id"].tolist()
        interacted_ids = list(set(user_df["product_id"].tolist()))

        # Build candidate set: positives + sampled negatives
        positives_with_labels: list[tuple[str, int]] = []
        for _, row in user_df.iterrows():
            label = LABEL_PURCHASE if row["interaction_type"] == "PURCHASE" else LABEL_VIEW_CART
            positives_with_labels.append((row["product_id"], label))

        # Deduplicate: keep highest label per product
        pos_by_pid: dict[str, int] = {}
        for pid, lbl in positives_with_labels:
            pos_by_pid[pid] = max(pos_by_pid.get(pid, 0), lbl)
        positives_with_labels = list(pos_by_pid.items())

        if not positives_with_labels:
            continue

        n_positives = len(positives_with_labels)
        target_negatives = min(
            n_positives * neg_pos_ratio,
            max_candidates_per_user - n_positives,
        )

        candidate_neg_pool = [pid for pid in all_product_ids if pid not in pos_by_pid]
        if len(candidate_neg_pool) > target_negatives:
            negatives = rng.sample(candidate_neg_pool, target_negatives)
        else:
            negatives = candidate_neg_pool

        candidate_ids = list(pos_by_pid.keys()) + negatives
        if len(candidate_ids) < 2:
            continue

        # Score candidates against 3 retrieval sources
        collab_raw = _compute_collab_scores(user_id, candidate_ids)
        content_raw = _compute_content_scores(viewed, candidate_ids)
        assoc_raw = _compute_association_scores(purchased, candidate_ids)

        collab_scores = _normalize_dict(collab_raw)
        content_scores = _normalize_dict(content_raw)
        assoc_scores = _normalize_dict(assoc_raw)

        recent_category_ids = {
            product_cat.get(pid) for pid in (purchased + viewed)[:5] if product_cat.get(pid)
        }

        group_size = 0
        for pid in candidate_ids:
            cs = collab_scores.get(pid, 0.0)
            cn = content_scores.get(pid, 0.0)
            asc = assoc_scores.get(pid, 0.0)
            num_sources = int(cs > 0) + int(cn > 0) + int(asc > 0)
            pop = item_popularity.get(pid, 0.0)
            same_cat = 1.0 if product_cat.get(pid) in recent_category_ids else 0.0

            X_rows.append([cs, cn, asc, float(num_sources), pop, float(interaction_count), same_cat])
            y.append(pos_by_pid.get(pid, LABEL_NEGATIVE))
            group_size += 1

        groups.append(group_size)

    if not X_rows:
        raise ValueError("No training samples generated")

    X = np.asarray(X_rows, dtype=np.float32)
    y_arr = np.asarray(y, dtype=np.int32)

    logger.info(
        "LTR training data: %d samples, %d groups, %d features, "
        "positives=%d, negatives=%d",
        len(X), len(groups), X.shape[1],
        int((y_arr > 0).sum()),
        int((y_arr == 0).sum()),
    )
    assert X.shape[1] == len(FEATURE_NAMES)

    return X, y_arr, groups
