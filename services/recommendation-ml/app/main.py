import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.middleware.camel_case import CamelCaseMiddleware
from app.models.sasrec_recommender import SASRecRecommender
from app.services.training_service import TrainingService
from app.services.prediction_service import PredictionService
from app.services.evaluation_service import EvaluationService

# Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Global instances (ML layer) — SASRec (RecTools, ACM RecSys 2025)
recommender = SASRecRecommender()
training_service = TrainingService(recommender)
prediction_service = PredictionService(recommender)
evaluation_service = EvaluationService(recommender)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application startup and shutdown resources."""
    # ── Startup ──
    logger.info("Recommendation Service starting...")

    from app.utils.db import init_pool, create_tables
    try:
        init_pool()
        create_tables()
    except Exception as e:
        logger.warning("Database connection failed (non-fatal): %s", e)

    from app.cache.redis_cache import init_redis
    try:
        init_redis()
    except Exception as e:
        logger.warning("Redis connection failed (non-fatal): %s", e)

    from app.consumers.kafka_consumer import kafka_consumer_manager
    try:
        kafka_consumer_manager.start()
    except Exception as e:
        logger.warning("Kafka consumer failed to start (non-fatal): %s", e)

    from app.scheduler import start_scheduler
    try:
        start_scheduler()
    except Exception as e:
        logger.warning("Auto-retrain scheduler failed to start (non-fatal): %s", e)

    if recommender.is_loaded:
        logger.info("Pre-trained SASRec model loaded successfully")
    else:
        logger.info("No pre-trained SASRec model found. Train via POST /api/v1/admin/recommendations/ml/train")

    logger.info("Recommendation Service ready on port 8092")

    yield

    # ── Shutdown ──
    logger.info("Recommendation Service shutting down...")

    from app.scheduler import stop_scheduler
    stop_scheduler()

    from app.consumers.kafka_consumer import kafka_consumer_manager as kcm
    kcm.stop()

    from app.cache.redis_cache import close_redis
    close_redis()

    from app.utils.db import close_pool
    close_pool()

    logger.info("Recommendation Service stopped")


# FastAPI app
app = FastAPI(
    title="Recommendation Service",
    description="AI-powered product recommendation service with hybrid filtering (BPR + pgvector + association rules)",
    version="2.0.0",
    lifespan=lifespan,
)

# Snake_case → camelCase response keys (match Java/Spring Boot convention)
app.add_middleware(CamelCaseMiddleware)

# Register all routers
from app.routers import health, recommendations, admin, internal  # noqa: E402

app.include_router(health.router)
app.include_router(recommendations.router)
app.include_router(admin.router)
app.include_router(internal.router)
