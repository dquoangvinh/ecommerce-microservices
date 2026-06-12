"""
Two-stage hybrid recommender combiner.

Stage 1 (retrieval): 3 independent sources generate candidates:
    - Collaborative filtering (SASRec via RecTools)
    - Content-based similarity (Sentence Transformers + pgvector)
    - Association rules (co-purchase)

Stage 2 (reranking): LightGBM LambdaRank ranker scores candidates using
    source scores + auxiliary features. Falls back to weighted hybrid
    if the reranker is not trained yet.

Production architecture pattern: Amazon, Criteo, Yandex all use two-stage
retrieval -> rerank with gradient-boosted rankers at the top.
"""

import logging

import numpy as np

from app.config import settings
from app.models.ltr_reranker import FEATURE_NAMES, LTRReranker

logger = logging.getLogger(__name__)

# Module-level reranker instance (loaded once, reused across requests).
_reranker: LTRReranker | None = None


def get_reranker() -> LTRReranker:
    """Lazy-init module-level reranker."""
    global _reranker
    if _reranker is None:
        _reranker = LTRReranker()
    return _reranker


def _normalize_scores(items: list[dict]) -> list[dict]:
    """Min-max normalize scores within a source. Identical scores -> 1.0."""
    if not items:
        return []

    scores = [item["score"] for item in items]
    min_score = min(scores)
    max_score = max(scores)
    score_range = max_score - min_score

    normalized = []
    for item in items:
        norm = 1.0 if score_range == 0 else (item["score"] - min_score) / score_range
        normalized.append({**item, "normalized_score": norm})
    return normalized


def _merge_candidates(
    norm_collab: list[dict],
    norm_content: list[dict],
    norm_association: list[dict],
) -> dict[str, dict]:
    """Merge candidates from all sources into a single keyed dict.

    Each entry tracks per-source normalized scores for feature engineering.
    """
    merged: dict[str, dict] = {}

    def _add(items: list[dict], score_key: str, source_label: str):
        for item in items:
            pid = item["product_id"]
            if pid not in merged:
                merged[pid] = {
                    "product_id": pid,
                    "product_name": item.get("product_name", ""),
                    "category_id": item.get("category_id"),
                    "category_name": item.get("category_name", ""),
                    "collab_score": 0.0,
                    "content_score": 0.0,
                    "association_score": 0.0,
                    "source_labels": [],
                    "reason": item.get("reason", source_label),
                    "_best_source_score": 0.0,
                }
            merged[pid][score_key] = item["normalized_score"]
            merged[pid]["source_labels"].append(source_label)
            if item["normalized_score"] > merged[pid]["_best_source_score"]:
                merged[pid]["_best_source_score"] = item["normalized_score"]
                merged[pid]["reason"] = item.get("reason", source_label)

    _add(norm_collab, "collab_score", "AI collaborative filtering")
    _add(norm_content, "content_score", "Content-based similarity")
    _add(norm_association, "association_score", "Frequently bought together")

    return merged


def _build_features(
    merged: dict[str, dict],
    user_interaction_count: int,
    item_popularity: dict[str, float] | None,
    recent_category_ids: set[str] | None,
) -> np.ndarray:
    """Build feature matrix for the reranker.

    Feature order must match FEATURE_NAMES in ltr_reranker.py.
    """
    item_popularity = item_popularity or {}
    recent_category_ids = recent_category_ids or set()

    rows = []
    for entry in merged.values():
        num_sources = (
            int(entry["collab_score"] > 0)
            + int(entry["content_score"] > 0)
            + int(entry["association_score"] > 0)
        )
        pop = item_popularity.get(entry["product_id"], 0.0)
        same_cat = 1.0 if entry.get("category_id") in recent_category_ids else 0.0

        rows.append([
            entry["collab_score"],
            entry["content_score"],
            entry["association_score"],
            float(num_sources),
            pop,
            float(user_interaction_count),
            same_cat,
        ])

    assert len(rows[0]) == len(FEATURE_NAMES) if rows else True, (
        f"Feature count mismatch: {len(rows[0]) if rows else 0} != {len(FEATURE_NAMES)}"
    )
    return np.asarray(rows, dtype=np.float32) if rows else np.zeros((0, len(FEATURE_NAMES)))


def _weighted_fallback(
    merged: dict[str, dict],
    has_collaborative: bool,
) -> list[dict]:
    """Static weighted combiner used when LTR reranker is not trained."""
    if has_collaborative:
        w_collab = settings.weight_collaborative
        w_content = settings.weight_content
        w_assoc = settings.weight_association
    else:
        w_collab = 0.0
        w_content = settings.weight_content_cold
        w_assoc = settings.weight_association_cold

    results = []
    for entry in merged.values():
        score = (
            w_collab * entry["collab_score"]
            + w_content * entry["content_score"]
            + w_assoc * entry["association_score"]
        )
        results.append({
            "product_id": entry["product_id"],
            "product_name": entry["product_name"],
            "category_id": entry["category_id"],
            "category_name": entry["category_name"],
            "score": round(score, 6),
            "reason": entry["reason"],
        })

    return sorted(results, key=lambda x: x["score"], reverse=True)


def combine(
    content_based: list[dict],
    collaborative: list[dict],
    association_based: list[dict],
    limit: int,
    user_interaction_count: int = 0,
    item_popularity: dict[str, float] | None = None,
    recent_category_ids: set[str] | None = None,
) -> list[dict]:
    """Two-stage combiner: retrieve candidates -> rerank with LightGBM.

    Each input list is expected to have dicts with at least:
        product_id, product_name, category_id, category_name, score, reason

    If the LTR reranker is not trained (settings.hybrid_mode=='weighted' or
    reranker not loaded), falls back to the weighted static combiner.
    """
    has_collaborative = len(collaborative) > 0

    norm_collab = _normalize_scores(collaborative)
    norm_content = _normalize_scores(content_based)
    norm_association = _normalize_scores(association_based)

    merged = _merge_candidates(norm_collab, norm_content, norm_association)

    if not merged:
        return []

    reranker = get_reranker()
    use_ltr = settings.hybrid_mode == "ltr" and reranker.is_loaded

    if use_ltr:
        features = _build_features(
            merged,
            user_interaction_count=user_interaction_count,
            item_popularity=item_popularity,
            recent_category_ids=recent_category_ids,
        )
        candidates = [
            {
                "product_id": e["product_id"],
                "product_name": e["product_name"],
                "category_id": e["category_id"],
                "category_name": e["category_name"],
                "score": 0.0,
                "reason": e["reason"],
            }
            for e in merged.values()
        ]
        reranked = reranker.rerank(candidates, features, limit=limit)
        logger.info(
            "Two-stage combiner: retrieved %d candidates, LightGBM reranked to top %d",
            len(merged), len(reranked),
        )
        return reranked

    logger.info(
        "Two-stage combiner falling back to weighted hybrid (LTR not trained): "
        "%d candidates -> top %d",
        len(merged), limit,
    )
    results = _weighted_fallback(merged, has_collaborative)
    return results[:limit]
