import logging
import threading

from app.config import settings
from app.models.data_loader import DataLoader
from app.models.ltr_reranker import LTRReranker
from app.models.sasrec_recommender import SASRecRecommender

logger = logging.getLogger(__name__)


class TrainingService:
    """Manages training lifecycle for both SASRec (stage 1) and LightGBM Ranker (stage 2)."""

    def __init__(self, recommender: SASRecRecommender):
        self.recommender = recommender
        self.data_loader = DataLoader()
        self.status = "idle"  # idle, training, completed, failed
        self.error: str | None = None
        self.ltr_status = "idle"  # separate status for stage-2 ranker
        self.ltr_error: str | None = None
        self._lock = threading.Lock()

    def train_async(
        self,
        epochs: int | None = None,
        components: int | None = None,
        learning_rate: float | None = None,
    ) -> dict:
        """Start training in a background thread.

        `components` kept for API compatibility — maps to n_factors for SASRec.
        """
        with self._lock:
            if self.status == "training":
                return {"status": "training", "message": "Training already in progress"}

            self.status = "training"
            self.error = None

        thread = threading.Thread(
            target=self._train,
            args=(epochs, components, learning_rate),
            daemon=True,
        )
        thread.start()

        return {"status": "training", "message": "Training started"}

    def _train(
        self,
        epochs: int | None,
        components: int | None,
        learning_rate: float | None,
    ):
        """Internal training method run in background thread."""
        try:
            logger.info("Loading sequential interaction data for SASRec...")
            df = self.data_loader.load_sequential_interactions()

            if df.empty:
                self.status = "failed"
                self.error = "No interaction data available for training"
                logger.warning(self.error)
                return

            logger.info("Starting SASRec training on %d events...", len(df))
            self.recommender.train(
                interactions_df=df,
                epochs=epochs,
                n_factors=components,
                learning_rate=learning_rate,
            )

            self.status = "completed"
            logger.info("SASRec training completed successfully")

        except Exception as e:
            self.status = "failed"
            self.error = str(e)
            logger.error("Training failed: %s", e, exc_info=True)

    def get_status(self) -> dict:
        """Get current training status (both SASRec and LTR)."""
        meta = self.recommender.metadata
        reranker = LTRReranker()
        return {
            "status": self.status,
            "engine": meta.get("engine", settings.cf_engine),
            "algorithm": meta.get("algorithm", "sasrec"),
            "last_trained_at": meta.get("last_trained_at"),
            "training_duration_seconds": meta.get("training_duration_seconds"),
            "n_users": meta.get("n_users", 0),
            "n_items": meta.get("n_items", 0),
            "n_interactions": meta.get("n_interactions", 0),
            "device": meta.get("device"),
            "error": self.error,
            "ltr_status": self.ltr_status,
            "ltr_error": self.ltr_error,
            "ltr_loaded": reranker.is_loaded,
            "ltr_metadata": reranker.metadata,
        }

    # ------------------------------------------------------------------
    # Stage-2 LightGBM Ranker training
    # ------------------------------------------------------------------

    def train_ltr_async(self) -> dict:
        """Train the LightGBM LambdaRank reranker asynchronously.

        Requires SASRec stage-1 to be loaded (builds training data using it).
        """
        with self._lock:
            if not self.recommender.is_loaded:
                return {
                    "status": "failed",
                    "message": "Stage-1 SASRec must be trained before LTR reranker",
                }
            if self.ltr_status == "training":
                return {"status": "training", "message": "LTR training already in progress"}
            self.ltr_status = "training"
            self.ltr_error = None

        thread = threading.Thread(target=self._train_ltr, daemon=True)
        thread.start()
        return {"status": "training", "message": "LTR training started"}

    def _train_ltr(self):
        """Internal LTR training method run in background thread."""
        try:
            from app.services.ltr_training_data import build_training_data

            logger.info("Building LTR training data (features + labels + groups)...")
            X, y, groups = build_training_data()

            reranker = LTRReranker()
            reranker.train(X, y, groups)

            # Reload the module-level reranker instance used by hybrid_combiner
            from app.services import hybrid_combiner
            hybrid_combiner._reranker = None  # force re-init on next call

            self.ltr_status = "completed"
            logger.info("LTR training completed successfully")

        except Exception as e:
            self.ltr_status = "failed"
            self.ltr_error = str(e)
            logger.error("LTR training failed: %s", e, exc_info=True)
