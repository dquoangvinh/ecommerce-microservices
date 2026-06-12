from fastapi import APIRouter

from app.schemas.responses import HealthResponse
from app.utils.db import check_db_connection
from app.cache.redis_cache import check_redis_connection

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health_check():
    from app.main import recommender

    return HealthResponse(
        status="ok",
        model_loaded=recommender.is_loaded,
        database_connected=check_db_connection(),
        redis_connected=check_redis_connection(),
    )
