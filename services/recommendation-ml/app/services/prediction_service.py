import logging

from app.models.sasrec_recommender import SASRecRecommender

logger = logging.getLogger(__name__)


class PredictionService:
    """Service for generating user recommendations."""

    def __init__(self, recommender: SASRecRecommender):
        self.recommender = recommender

    def get_predictions(self, user_id: str, limit: int = 20) -> list[dict]:
        """Get collaborative filtering predictions for a user.

        Returns list of {"product_id": str, "score": float} dicts.
        """
        if not self.recommender.is_loaded:
            logger.warning("Model not loaded")
            return []

        predictions = self.recommender.predict(user_id, limit)

        return [
            {"product_id": product_id, "score": round(score, 6)}
            for product_id, score in predictions
        ]
