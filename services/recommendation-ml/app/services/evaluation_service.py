"""Evaluation service for SASRec collaborative filtering model.

Uses RecTools built-in metrics (Precision@K, Recall@K, NDCG@K) with a
time-based train/test split to avoid data leakage.

Also includes hybrid weight tuning via grid search over Precision@K / NDCG@K
(GridSearchCV-style exhaustive search over weight combinations), adapted to
work with SASRec per-user scores.
"""

import logging
from itertools import product as itertools_product

import numpy as np
import pandas as pd
from rectools import Columns
from rectools.dataset import Dataset as RTDataset
from rectools.metrics import NDCG, Precision, Recall, calc_metrics
from rectools.models import SASRecModel

from app.config import settings
from app.models.data_loader import DataLoader
from app.models.sasrec_recommender import SASRecRecommender

logger = logging.getLogger(__name__)


class EvaluationService:
    """Service for evaluating the SASRec recommendation model."""

    def __init__(self, recommender: SASRecRecommender):
        self.recommender = recommender
        self.data_loader = DataLoader()

    def evaluate(self, k_values: list[int] | None = None) -> dict:
        """Evaluate SASRec using a time-based train/test split.

        Retrains a fresh model on the train split (no data leakage), then
        measures Precision@K, Recall@K, NDCG@K on the test split.
        """
        if not self.recommender.is_loaded:
            return {"error": "Model not loaded"}

        if k_values is None:
            k_values = [5, 10, 20]

        try:
            df = self.data_loader.load_sequential_interactions()
            if df.empty:
                return {"error": "No interaction data available"}

            train_df, test_df = _time_based_split(df, test_fraction=0.2)
            if train_df.empty or test_df.empty:
                return {"error": "Train or test split is empty"}

            logger.info(
                "Evaluation: retraining on %d events, testing on %d",
                len(train_df), len(test_df),
            )

            eval_model, eval_dataset = _train_eval_model(train_df)

            test_users = test_df[Columns.User].unique().tolist()
            k_max = max(k_values)

            recos = eval_model.recommend(
                users=test_users,
                dataset=eval_dataset,
                k=k_max,
                filter_viewed=True,
                on_unsupported_targets="ignore",
            )

            metrics = {}
            for k in k_values:
                metrics[f"Precision@{k}"] = Precision(k=k)
                metrics[f"Recall@{k}"] = Recall(k=k)
                metrics[f"NDCG@{k}"] = NDCG(k=k, log_base=2)

            results = calc_metrics(
                metrics=metrics,
                reco=recos,
                interactions=test_df,
                prev_interactions=train_df,
            )

            formatted = {
                "engine": "rectools",
                "algorithm": "sasrec",
                "precision_at_k": {
                    f"@{k}": round(results[f"Precision@{k}"], 4) for k in k_values
                },
                "recall_at_k": {
                    f"@{k}": round(results[f"Recall@{k}"], 4) for k in k_values
                },
                "ndcg_at_k": {
                    f"@{k}": round(results[f"NDCG@{k}"], 4) for k in k_values
                },
                "n_users_train": train_df[Columns.User].nunique(),
                "n_users_test": test_df[Columns.User].nunique(),
                "n_items": df[Columns.Item].nunique(),
                "n_interactions": len(df),
                "train_interactions": len(train_df),
                "test_interactions": len(test_df),
                "last_trained_at": self.recommender.metadata.get("last_trained_at"),
            }

            logger.info(
                "Evaluation: P@10=%.4f, R@10=%.4f, NDCG@10=%.4f",
                formatted["precision_at_k"].get("@10", 0),
                formatted["recall_at_k"].get("@10", 0),
                formatted["ndcg_at_k"].get("@10", 0),
            )

            return formatted

        except Exception as e:
            logger.error("Evaluation failed: %s", e, exc_info=True)
            return {"error": str(e)}

    def evaluate_with_baselines(self, k_values: list[int] | None = None) -> dict:
        """Benchmark SASRec against classic baselines on the same train/test split.

        Follows ACM RecSys evaluation conventions (Ferrari Dacrema 2019, Sun et
        al. 2023) — report *relative improvement over Popularity* as the
        defensible contribution, not raw NDCG numbers which depend on dataset
        density. Baselines are the ones every RecSys paper compares against:

        * **Random** — uniform random from the item catalog. Lower bound.
        * **Popularity** — top-K most-interacted items on the train split.
        * **ItemKNN** — item-item collaborative filtering via co-occurrence
          (Jaccard-style similarity), user's history aggregated.
        * **SASRec (stage 1)** — our model, collaborative only.
        * **SASRec + Weighted Hybrid** — production config.

        Returns one row per model with P@K / R@K / NDCG@K for each K.
        """
        if k_values is None:
            k_values = [5, 10, 20]

        if not self.recommender.is_loaded:
            return {"error": "Model not loaded — train first"}

        try:
            df = self.data_loader.load_sequential_interactions()
            if df.empty:
                return {"error": "No interaction data available"}

            train_df, test_df = _time_based_split(df, test_fraction=0.2)
            if train_df.empty or test_df.empty:
                return {"error": "Train or test split is empty"}

            logger.info("Benchmark eval: retraining SASRec on %d events...", len(train_df))
            eval_model, eval_dataset = _train_eval_model(train_df)

            test_users = test_df[Columns.User].unique().tolist()
            k_max = max(max(k_values), settings.retrieval_candidates_per_source)

            collab_recos = eval_model.recommend(
                users=test_users,
                dataset=eval_dataset,
                k=k_max,
                filter_viewed=True,
                on_unsupported_targets="ignore",
            )
            collab_by_user = dict(tuple(collab_recos.groupby(Columns.User)))

            item_popularity = _compute_item_popularity(train_df)
            cooccurrence = _compute_cooccurrence(train_df)
            user_histories = (
                train_df.groupby(Columns.User)[Columns.Item].apply(list).to_dict()
            )
            all_items = df[Columns.Item].unique().tolist()
            test_user_items = test_df.groupby(Columns.User)[Columns.Item].apply(set).to_dict()

            rng = np.random.default_rng(seed=42)

            # Each entry = model name -> function(user) -> list of ranked item IDs.
            strategies = {
                "random": lambda u: _rank_random(all_items, user_histories.get(u, []), k_max, rng),
                "popularity": lambda u: _rank_popularity(item_popularity, user_histories.get(u, []), k_max),
                "itemknn": lambda u: _rank_itemknn(user_histories.get(u, []), cooccurrence, k_max),
                "sasrec": lambda u: _rank_sasrec(collab_by_user.get(u, pd.DataFrame()), k_max),
                "sasrec_weighted": lambda u: _rank_weighted(
                    u, collab_by_user.get(u, pd.DataFrame()),
                    user_histories.get(u, []), item_popularity, cooccurrence, k_max,
                ),
            }

            results_by_model: dict = {}
            for model_name, rank_fn in strategies.items():
                per_k = {k: {"precision": [], "recall": [], "ndcg": []} for k in k_values}

                for user, test_items in test_user_items.items():
                    if not test_items:
                        continue
                    ranked = rank_fn(user)
                    if not ranked:
                        continue

                    for k in k_values:
                        top_k = ranked[:k]
                        hits = sum(1 for item in top_k if item in test_items)
                        per_k[k]["precision"].append(hits / k)
                        per_k[k]["recall"].append(hits / len(test_items))
                        per_k[k]["ndcg"].append(_ndcg_at_k(top_k, test_items, k))

                results_by_model[model_name] = {
                    "precision_at_k": {f"@{k}": round(float(np.mean(per_k[k]["precision"]) if per_k[k]["precision"] else 0.0), 4) for k in k_values},
                    "recall_at_k":    {f"@{k}": round(float(np.mean(per_k[k]["recall"])    if per_k[k]["recall"]    else 0.0), 4) for k in k_values},
                    "ndcg_at_k":      {f"@{k}": round(float(np.mean(per_k[k]["ndcg"])      if per_k[k]["ndcg"]      else 0.0), 4) for k in k_values},
                }
                logger.info(
                    "Benchmark %s: P@10=%.4f R@10=%.4f NDCG@10=%.4f",
                    model_name,
                    results_by_model[model_name]["precision_at_k"].get("@10", 0),
                    results_by_model[model_name]["recall_at_k"].get("@10", 0),
                    results_by_model[model_name]["ndcg_at_k"].get("@10", 0),
                )

            return {
                "engine": "benchmark_comparison",
                "split": "time_based_80_20",
                "k_values": k_values,
                "dataset": {
                    "n_users": df[Columns.User].nunique(),
                    "n_items": df[Columns.Item].nunique(),
                    "n_interactions": len(df),
                    "train_interactions": len(train_df),
                    "test_interactions": len(test_df),
                    "density_pct": round(100 * len(df) / (df[Columns.User].nunique() * df[Columns.Item].nunique()), 2),
                    "avg_interactions_per_user": round(len(df) / df[Columns.User].nunique(), 1),
                },
                "models": results_by_model,
            }

        except Exception as e:
            logger.error("Benchmark evaluation failed: %s", e, exc_info=True)
            return {"error": str(e)}

    def evaluate_full_pipeline(self, k_values: list[int] | None = None, use_ltr: bool = True) -> dict:
        """Evaluate the full two-stage retrieve-and-rank pipeline.

        Mirrors the production personalised-recs endpoint but uses a time-based
        80/20 split so there is no data leakage:

        * Stage 1 retrieval — three sources combined:
            * Collaborative  : SASRec trained on the train split.
            * Content proxy  : item-popularity from the train split (pgvector
                               content scores are DB-backed and can't be
                               recomputed per-split without leakage, so we use
                               popularity as a conservative proxy — the same
                               proxy :func:`tune_hybrid_weights` uses).
            * Association    : co-occurrence from the train split.
        * Stage 2 rerank —
            * ``use_ltr=True``  : LightGBM LambdaRank with 7 production features.
            * ``use_ltr=False`` : static weighted sum using ``settings`` weights
                                  (0.4 / 0.4 / 0.2 by default), the fallback
                                  that kicks in when the LTR model is absent.

        Returns Precision@K / Recall@K / NDCG@K for each ``k`` in ``k_values``.
        """
        if k_values is None:
            k_values = [5, 10, 20]

        if not self.recommender.is_loaded:
            return {"error": "Model not loaded — train first"}

        try:
            df = self.data_loader.load_sequential_interactions()
            if df.empty:
                return {"error": "No interaction data available"}

            train_df, test_df = _time_based_split(df, test_fraction=0.2)
            if train_df.empty or test_df.empty:
                return {"error": "Train or test split is empty"}

            logger.info(
                "Full-pipeline eval: retraining SASRec on %d events, %d test events, use_ltr=%s",
                len(train_df), len(test_df), use_ltr,
            )

            eval_model, eval_dataset = _train_eval_model(train_df)

            test_users = test_df[Columns.User].unique().tolist()
            k_max = max(max(k_values), settings.retrieval_candidates_per_source)

            collab_recos = eval_model.recommend(
                users=test_users,
                dataset=eval_dataset,
                k=k_max,
                filter_viewed=True,
                on_unsupported_targets="ignore",
            )
            collab_by_user = dict(tuple(collab_recos.groupby(Columns.User)))

            item_popularity = _compute_item_popularity(train_df)
            cooccurrence = _compute_cooccurrence(train_df)
            user_histories = (
                train_df.groupby(Columns.User)[Columns.Item].apply(list).to_dict()
            )
            user_interaction_counts = (
                train_df.groupby(Columns.User)[Columns.Item].count().to_dict()
            )

            # Optional LTR reranker — loaded from the disk checkpoint produced
            # by /ml/train-ltr. We deliberately reuse the production LTR model
            # rather than retraining it per-eval: LTR takes scores from 3
            # retrieval sources as features, and the features computed here
            # (from train_df only) already avoid leakage on the retrieval side.
            ltr_reranker = None
            if use_ltr:
                from app.models.ltr_reranker import LTRReranker  # noqa: WPS433
                # LTRReranker auto-loads from disk in __init__ via _try_load().
                candidate = LTRReranker()
                if candidate.is_loaded:
                    ltr_reranker = candidate
                else:
                    logger.info("LTR model not loaded — falling back to weighted combine")
                    use_ltr = False

            test_user_items = test_df.groupby(Columns.User)[Columns.Item].apply(set).to_dict()

            per_k_metrics = {k: {"precision": [], "recall": [], "ndcg": []} for k in k_values}

            for user, test_items in test_user_items.items():
                if not test_items:
                    continue

                history = user_histories.get(user, [])
                user_collab = collab_by_user.get(user, pd.DataFrame())

                ranked_items = _rank_candidates_for_user(
                    user=user,
                    user_collab=user_collab,
                    user_history=history,
                    item_popularity=item_popularity,
                    cooccurrence=cooccurrence,
                    user_interaction_count=user_interaction_counts.get(user, 0),
                    use_ltr=use_ltr,
                    ltr_reranker=ltr_reranker,
                )

                if not ranked_items:
                    continue

                for k in k_values:
                    top_k = ranked_items[:k]
                    hits = sum(1 for item in top_k if item in test_items)
                    per_k_metrics[k]["precision"].append(hits / k)
                    per_k_metrics[k]["recall"].append(hits / len(test_items))
                    per_k_metrics[k]["ndcg"].append(_ndcg_at_k(top_k, test_items, k))

            def _mean(xs: list) -> float:
                return float(np.mean(xs)) if xs else 0.0

            formatted = {
                "engine": "rectools+lightgbm" if use_ltr else "rectools+weighted",
                "algorithm": "sasrec + " + ("ltr_rerank" if use_ltr else "weighted_hybrid"),
                "use_ltr": use_ltr,
                "precision_at_k": {
                    f"@{k}": round(_mean(per_k_metrics[k]["precision"]), 4) for k in k_values
                },
                "recall_at_k": {
                    f"@{k}": round(_mean(per_k_metrics[k]["recall"]), 4) for k in k_values
                },
                "ndcg_at_k": {
                    f"@{k}": round(_mean(per_k_metrics[k]["ndcg"]), 4) for k in k_values
                },
                "n_users_train": train_df[Columns.User].nunique(),
                "n_users_test": test_df[Columns.User].nunique(),
                "n_items": df[Columns.Item].nunique(),
                "n_interactions": len(df),
                "train_interactions": len(train_df),
                "test_interactions": len(test_df),
                "weights": {
                    "collaborative": settings.weight_collaborative,
                    "content": settings.weight_content,
                    "association": settings.weight_association,
                },
                "last_trained_at": self.recommender.metadata.get("last_trained_at"),
            }

            logger.info(
                "Full-pipeline eval: P@10=%.4f, R@10=%.4f, NDCG@10=%.4f (use_ltr=%s)",
                formatted["precision_at_k"].get("@10", 0),
                formatted["recall_at_k"].get("@10", 0),
                formatted["ndcg_at_k"].get("@10", 0),
                use_ltr,
            )
            return formatted

        except Exception as e:
            logger.error("Full-pipeline evaluation failed: %s", e, exc_info=True)
            return {"error": str(e)}

    def tune_hybrid_weights(
        self,
        k: int = 10,
        step: float = 0.1,
        metric: str = "ndcg",
    ) -> dict:
        """Find optimal hybrid combiner weights via grid search.

        Simplified version for SASRec: builds per-user score proxies from
        train interactions (popularity, co-occurrence) and tests weight combos.
        """
        if not self.recommender.is_loaded:
            return {"error": "Model not loaded — train first"}

        try:
            df = self.data_loader.load_sequential_interactions()
            if df.empty:
                return {"error": "No interaction data available"}

            train_df, test_df = _time_based_split(df, test_fraction=0.2)
            if train_df.empty or test_df.empty:
                return {"error": "Train or test split is empty"}

            eval_model, eval_dataset = _train_eval_model(train_df)

            test_users = test_df[Columns.User].unique().tolist()
            k_max = max(k, 20)
            collab_recos = eval_model.recommend(
                users=test_users,
                dataset=eval_dataset,
                k=k_max,
                filter_viewed=True,
                on_unsupported_targets="ignore",
            )

            item_popularity = _compute_item_popularity(train_df)
            cooccurrence = _compute_cooccurrence(train_df)

            user_histories = (
                train_df.groupby(Columns.User)[Columns.Item].apply(list).to_dict()
            )

            steps = [round(i * step, 2) for i in range(int(1 / step) + 1)]
            normal_grid = [
                (wc, wcb, wa)
                for wc, wcb, wa in itertools_product(steps, repeat=3)
                if abs(wc + wcb + wa - 1.0) < 1e-6
            ]
            cold_grid = [(round(w, 2), round(1.0 - w, 2)) for w in steps if w <= 1.0]

            logger.info(
                "Weight tuning: %d normal + %d cold-start combos (k=%d, metric=%s)",
                len(normal_grid), len(cold_grid), k, metric,
            )

            best_normal, normal_results = _grid_search(
                normal_grid,
                test_df,
                collab_recos,
                user_histories,
                item_popularity,
                cooccurrence,
                k,
                metric,
                is_cold_start=False,
            )
            best_cold, cold_results = _grid_search(
                [(0.0, wcb, wa) for wcb, wa in cold_grid],
                test_df,
                collab_recos,
                user_histories,
                item_popularity,
                cooccurrence,
                k,
                metric,
                is_cold_start=True,
            )

            logger.info(
                "Weight tuning complete. Best normal: collab=%.1f content=%.1f assoc=%.1f (%s=%.4f)",
                best_normal["w_collaborative"], best_normal["w_content"],
                best_normal["w_association"], metric, best_normal["score"],
            )

            return {
                "metric_optimized": f"{metric}@{k}",
                "grid_step": step,
                "total_combinations_tested": len(normal_results) + len(cold_results),
                "best_normal_weights": {
                    "w_collaborative": best_normal["w_collaborative"],
                    "w_content": best_normal["w_content"],
                    "w_association": best_normal["w_association"],
                    **best_normal["all_metrics"],
                },
                "best_cold_start_weights": {
                    "w_content": best_cold["w_content"],
                    "w_association": best_cold["w_association"],
                    **best_cold["all_metrics"],
                },
                "current_config": {
                    "normal": {
                        "w_collaborative": settings.weight_collaborative,
                        "w_content": settings.weight_content,
                        "w_association": settings.weight_association,
                    },
                    "cold_start": {
                        "w_content": settings.weight_content_cold,
                        "w_association": settings.weight_association_cold,
                    },
                },
                "normal_grid_results": sorted(
                    normal_results, key=lambda x: x[metric], reverse=True
                )[:10],
                "cold_start_grid_results": sorted(
                    cold_results, key=lambda x: x[metric], reverse=True
                )[:10],
            }

        except Exception as e:
            logger.error("Weight tuning failed: %s", e, exc_info=True)
            return {"error": str(e)}


# ======================================================================
# Module-level helper functions
# ======================================================================


def _time_based_split(
    df: pd.DataFrame, test_fraction: float = 0.2
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split interactions by time: latest `test_fraction` goes to test."""
    df_sorted = df.sort_values(Columns.Datetime).reset_index(drop=True)
    split_idx = int(len(df_sorted) * (1 - test_fraction))
    train = df_sorted.iloc[:split_idx].copy()
    test = df_sorted.iloc[split_idx:].copy()
    return train, test


def _make_eval_trainer():
    """Module-level trainer factory for eval model.

    Must be at module level (not a closure) for Lightning checkpoint pickling.
    """
    import torch
    from pytorch_lightning import Trainer
    use_cuda = torch.cuda.is_available() and settings.sasrec_use_fp16
    return Trainer(
        max_epochs=settings.sasrec_epochs,
        accelerator="gpu" if torch.cuda.is_available() else "cpu",
        devices=1,
        precision="16-mixed" if use_cuda else "32-true",
        enable_progress_bar=False,
        enable_checkpointing=False,
        logger=False,
    )


def _train_eval_model(train_df: pd.DataFrame) -> tuple[SASRecModel, RTDataset]:
    """Train a fresh SASRec model on the train split for evaluation."""
    dataset = RTDataset.construct(train_df)

    model = SASRecModel(
        n_factors=settings.sasrec_n_factors,
        n_blocks=settings.sasrec_n_blocks,
        n_heads=settings.sasrec_n_heads,
        session_max_len=settings.sasrec_session_max_len,
        dropout_rate=settings.sasrec_dropout_rate,
        loss=settings.sasrec_loss,
        batch_size=settings.sasrec_batch_size,
        epochs=settings.sasrec_epochs,
        lr=settings.sasrec_lr,
        train_min_user_interactions=settings.sasrec_min_user_interactions,
        deterministic=True,
        verbose=0,
        get_trainer_func=_make_eval_trainer,
    )
    model.fit(dataset)
    return model, dataset


def _compute_item_popularity(train_df: pd.DataFrame) -> dict:
    """Compute normalized popularity score per item."""
    counts = train_df[Columns.Item].value_counts()
    max_c = counts.max() if len(counts) > 0 else 1
    return {item: count / max_c for item, count in counts.items()}


def _compute_cooccurrence(train_df: pd.DataFrame) -> dict:
    """Compute item co-occurrence: item -> {other_item: normalized_score}."""
    user_items = train_df.groupby(Columns.User)[Columns.Item].apply(set).to_dict()
    cooc: dict = {}
    for items in user_items.values():
        items_list = list(items)
        for i, item_a in enumerate(items_list):
            if item_a not in cooc:
                cooc[item_a] = {}
            for item_b in items_list[i + 1:]:
                cooc[item_a][item_b] = cooc[item_a].get(item_b, 0) + 1
                if item_b not in cooc:
                    cooc[item_b] = {}
                cooc[item_b][item_a] = cooc[item_b].get(item_a, 0) + 1

    # Normalize per item
    for item, neighbors in cooc.items():
        if neighbors:
            max_n = max(neighbors.values())
            cooc[item] = {other: s / max_n for other, s in neighbors.items()}

    return cooc


def _rank_random(all_items: list, history: list, k: int, rng: np.random.Generator) -> list:
    """Random baseline — uniform sample over unseen items."""
    seen = set(history)
    candidates = [i for i in all_items if i not in seen]
    if not candidates:
        return []
    take = min(k, len(candidates))
    idx = rng.choice(len(candidates), size=take, replace=False)
    return [candidates[i] for i in idx]


def _rank_popularity(item_popularity: dict, history: list, k: int) -> list:
    """Popularity baseline — rank by train-split popularity, filter history."""
    seen = set(history)
    ranked = sorted(item_popularity.items(), key=lambda x: x[1], reverse=True)
    return [item for item, _ in ranked if item not in seen][:k]


def _rank_itemknn(history: list, cooccurrence: dict, k: int) -> list:
    """Item-KNN baseline — sum co-occurrence scores from user history items."""
    if not history:
        return []
    scores: dict = {}
    for h_item in history:
        if h_item in cooccurrence:
            for other, s in cooccurrence[h_item].items():
                scores[other] = scores.get(other, 0) + s
    seen = set(history)
    ranked = sorted(
        ((item, s) for item, s in scores.items() if item not in seen),
        key=lambda x: x[1], reverse=True,
    )
    return [item for item, _ in ranked][:k]


def _rank_sasrec(user_collab: pd.DataFrame, k: int) -> list:
    """SASRec-only — take top-K from the pretrained recommender output."""
    if user_collab.empty:
        return []
    sorted_df = user_collab.sort_values("score", ascending=False)
    return sorted_df[Columns.Item].head(k).tolist()


def _rank_weighted(user, user_collab, history, item_popularity, cooccurrence, k):
    """SASRec + Weighted Hybrid — production fallback config (0.4/0.4/0.2)."""
    scored: dict = {}

    if not user_collab.empty:
        cs = user_collab["score"].astype(float)
        max_c = float(cs.max()) if len(cs) else 1.0
        for _, row in user_collab.iterrows():
            item = row[Columns.Item]
            scored.setdefault(item, {})["c"] = (float(row["score"]) / max_c) if max_c > 0 else 0.0

    for item, pop in item_popularity.items():
        scored.setdefault(item, {})["p"] = float(pop)

    if history:
        assoc: dict = {}
        for h_item in history:
            for other, s in cooccurrence.get(h_item, {}).items():
                assoc[other] = assoc.get(other, 0) + s
        if assoc:
            max_a = max(assoc.values()) or 1.0
            for item, s in assoc.items():
                scored.setdefault(item, {})["a"] = s / max_a

    seen = set(history)
    w_c, w_p, w_a = settings.weight_collaborative, settings.weight_content, settings.weight_association
    combined = {
        item: w_c * s.get("c", 0.0) + w_p * s.get("p", 0.0) + w_a * s.get("a", 0.0)
        for item, s in scored.items()
        if item not in seen
    }
    return [item for item, _ in sorted(combined.items(), key=lambda x: x[1], reverse=True)][:k]


def _rank_candidates_for_user(
    user: str,
    user_collab: pd.DataFrame,
    user_history: list,
    item_popularity: dict,
    cooccurrence: dict,
    user_interaction_count: int,
    use_ltr: bool,
    ltr_reranker,
) -> list:
    """Build candidate set from 3 retrieval sources, then rerank.

    Returns a list of item IDs ordered by final score (best first). History
    items are filtered out so we don't re-recommend things the user already
    touched in the train split.
    """
    candidate_scores: dict = {}

    # Stage 1a — collaborative: raw SASRec scores, normalised to [0, 1].
    if not user_collab.empty:
        col_scores = user_collab["score"].astype(float)
        max_c = float(col_scores.max()) if len(col_scores) else 1.0
        for _, row in user_collab.iterrows():
            item = row[Columns.Item]
            raw = float(row.get("score", 0.0))
            candidate_scores.setdefault(item, {})["collab"] = (raw / max_c) if max_c > 0 else 0.0

    # Stage 1b — "content" proxy: item popularity from train split.
    #
    # Real production content ranking uses pgvector similarity on product
    # embeddings. Those embeddings are stored in the DB and cover ALL items
    # (regardless of split), so reading them here would leak test-set
    # information. Popularity from the train split gives an honest, leakage-
    # free signal that the combined model can exploit — and it's what
    # :func:`tune_hybrid_weights` already uses.
    for item, pop in item_popularity.items():
        candidate_scores.setdefault(item, {})["content"] = float(pop)

    # Stage 1c — association: co-occurrence with user's train history.
    if user_history:
        assoc_scores: dict = {}
        for h_item in user_history:
            if h_item in cooccurrence:
                for other, score in cooccurrence[h_item].items():
                    assoc_scores[other] = assoc_scores.get(other, 0) + score
        if assoc_scores:
            max_a = max(assoc_scores.values()) or 1.0
            for item, score in assoc_scores.items():
                candidate_scores.setdefault(item, {})["assoc"] = score / max_a

    # Strip history (already-seen items).
    seen = set(user_history)
    for item in list(candidate_scores.keys()):
        if item in seen:
            del candidate_scores[item]

    if not candidate_scores:
        return []

    if use_ltr and ltr_reranker is not None:
        # Feature matrix mirrors the 7 features the production reranker was
        # trained on — see app/services/ltr_training_data.py. The last
        # feature (is_same_category_as_recent) needs product category metadata
        # that isn't trivially recomputable from train_df alone, so we pass 0
        # as a conservative default — the other 6 features carry most of the
        # signal and the model was trained to handle missing category hints.
        items = list(candidate_scores.keys())
        feature_rows = []
        candidates = []
        for item in items:
            scores = candidate_scores[item]
            collab = scores.get("collab", 0.0)
            content = scores.get("content", 0.0)
            assoc = scores.get("assoc", 0.0)
            num_sources = sum(1 for v in (collab, content, assoc) if v > 0)
            feature_rows.append([
                collab, content, assoc,
                num_sources,
                item_popularity.get(item, 0.0),
                float(user_interaction_count),
                0.0,  # is_same_category_as_recent — see comment above
            ])
            candidates.append({"product_id": item, "score": 0.0})
        feats = np.asarray(feature_rows, dtype=float)
        try:
            reranked = ltr_reranker.rerank(candidates, feats, limit=len(items))
            return [c["product_id"] for c in reranked]
        except Exception as e:  # noqa: BLE001
            logger.warning("LTR rerank failed, falling back to weighted combine: %s", e)

    # Weighted combine fallback — mirrors HybridCombiner's static mode.
    w_c = settings.weight_collaborative
    w_cb = settings.weight_content
    w_a = settings.weight_association
    combined: dict = {}
    for item, scores in candidate_scores.items():
        combined[item] = (
            w_c * scores.get("collab", 0.0)
            + w_cb * scores.get("content", 0.0)
            + w_a * scores.get("assoc", 0.0)
        )
    return [item for item, _ in sorted(combined.items(), key=lambda x: x[1], reverse=True)]


def _ndcg_at_k(ranked_items: list, relevant: set, k: int) -> float:
    """NDCG@K with binary relevance (hit=1, miss=0)."""
    dcg = 0.0
    for i, item in enumerate(ranked_items[:k]):
        if item in relevant:
            dcg += 1.0 / np.log2(i + 2)
    # Ideal DCG: assume up to min(k, |relevant|) perfect hits.
    ideal_hits = min(k, len(relevant))
    idcg = sum(1.0 / np.log2(i + 2) for i in range(ideal_hits))
    return (dcg / idcg) if idcg > 0 else 0.0


def _combine_scores_for_user(
    user: str,
    user_collab_recos: pd.DataFrame,
    user_history: list,
    item_popularity: dict,
    cooccurrence: dict,
    w_collab: float,
    w_content: float,
    w_assoc: float,
) -> dict:
    """Compute combined score per item for a user."""
    combined: dict = {}

    for _, row in user_collab_recos.iterrows():
        item = row[Columns.Item]
        combined[item] = combined.get(item, 0.0) + w_collab * float(row.get("score", 0))

    if w_content > 0:
        for item, pop in item_popularity.items():
            combined[item] = combined.get(item, 0.0) + w_content * pop

    if w_assoc > 0 and user_history:
        assoc_scores: dict = {}
        for h_item in user_history:
            if h_item in cooccurrence:
                for other, score in cooccurrence[h_item].items():
                    assoc_scores[other] = assoc_scores.get(other, 0) + score
        if assoc_scores:
            max_assoc = max(assoc_scores.values())
            for item, score in assoc_scores.items():
                combined[item] = combined.get(item, 0.0) + w_assoc * (score / max_assoc)

    seen = set(user_history)
    return {item: s for item, s in combined.items() if item not in seen}


def _grid_search(
    grid: list,
    test_df: pd.DataFrame,
    collab_recos: pd.DataFrame,
    user_histories: dict,
    item_popularity: dict,
    cooccurrence: dict,
    k: int,
    metric: str,
    is_cold_start: bool = False,
) -> tuple[dict, list]:
    """Run grid search over weight combinations."""
    test_user_items = test_df.groupby(Columns.User)[Columns.Item].apply(set).to_dict()
    collab_by_user = dict(tuple(collab_recos.groupby(Columns.User)))

    results = []
    best = {"score": -1}

    for wc, wcb, wa in grid:
        precisions, recalls, ndcgs = [], [], []

        for user, test_items in test_user_items.items():
            if not test_items:
                continue

            user_collab = collab_by_user.get(user, pd.DataFrame())
            history = user_histories.get(user, [])

            combined = _combine_scores_for_user(
                user, user_collab, history, item_popularity, cooccurrence,
                wc, wcb, wa,
            )

            if not combined:
                continue

            top_k = sorted(combined.items(), key=lambda x: x[1], reverse=True)[:k]
            top_k_items = [item for item, _ in top_k]

            hits = sum(1 for item in top_k_items if item in test_items)
            precisions.append(hits / k)
            recalls.append(hits / len(test_items))

            dcg = sum(
                1.0 / np.log2(rank + 2)
                for rank, item in enumerate(top_k_items)
                if item in test_items
            )
            ideal_hits = min(len(test_items), k)
            idcg = sum(1.0 / np.log2(i + 2) for i in range(ideal_hits))
            ndcgs.append(dcg / idcg if idcg > 0 else 0)

        metrics = {
            "precision": round(float(np.mean(precisions)), 4) if precisions else 0,
            "recall": round(float(np.mean(recalls)), 4) if recalls else 0,
            "ndcg": round(float(np.mean(ndcgs)), 4) if ndcgs else 0,
        }

        entry = (
            {"w_content": wcb, "w_association": wa, **metrics}
            if is_cold_start
            else {"w_collaborative": wc, "w_content": wcb, "w_association": wa, **metrics}
        )
        results.append(entry)

        if metrics[metric] > best["score"]:
            best_entry = {"score": metrics[metric], "all_metrics": metrics}
            if is_cold_start:
                best_entry.update({"w_content": wcb, "w_association": wa})
            else:
                best_entry.update({
                    "w_collaborative": wc, "w_content": wcb, "w_association": wa,
                })
            best = best_entry

    return best, results
