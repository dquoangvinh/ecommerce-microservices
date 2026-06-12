import logging
from typing import List
from uuid import UUID

from fastapi import APIRouter, Header, Query

from app.cache.redis_cache import get_redis
from app.schemas.requests import TrackInteractionRequest
from app.schemas.responses import ApiResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/recommendations")

# Known limit values requested by the frontend.
_KNOWN_LIMITS = (12, 20)


def invalidate_user_recommendations(user_id: str) -> None:
    """Delete cached recommendations for a specific user (explicit DELETE, no SCAN)."""
    r = get_redis()
    if r is None:
        return
    keys = [f"rec:user_recommendations:{user_id}:{lim}" for lim in _KNOWN_LIMITS]
    try:
        deleted = r.delete(*keys)
        if deleted:
            logger.debug("Invalidated %d recommendation cache keys for user %s", deleted, user_id)
    except Exception as e:
        logger.debug("Cache invalidation error for user %s: %s", user_id, e)


@router.get("/products/{product_id}/similar", response_model=ApiResponse)
def get_similar_products(
    product_id: UUID,
    limit: int = Query(default=10, ge=1, le=50),
):
    from app.services import recommendation_service

    results = recommendation_service.get_similar(str(product_id), limit)
    return ApiResponse.ok(data=results).model_dump()


@router.get("/products/{product_id}/bought-together", response_model=ApiResponse)
def get_bought_together(
    product_id: UUID,
    limit: int = Query(default=10, ge=1, le=50),
):
    from app.services import recommendation_service

    results = recommendation_service.get_bought_together(str(product_id), limit)
    return ApiResponse.ok(data=results).model_dump()


@router.get("/users/me/personalized", response_model=ApiResponse)
def get_personalized(
    user_id: UUID = Header(alias="X-User-Id"),
    limit: int = Query(default=20, ge=1, le=100),
):
    from app.services import recommendation_service

    results = recommendation_service.get_personalized(str(user_id), limit)
    return ApiResponse.ok(data=results).model_dump()


@router.get("/trending", response_model=ApiResponse)
def get_trending(
    limit: int = Query(default=20, ge=1, le=100),
    category_id: UUID | None = Query(default=None, alias="categoryId"),
):
    from app.services import trending_service

    results = trending_service.get_trending_last_week(
        limit, category_id=str(category_id) if category_id else None,
    )
    return ApiResponse.ok(data=results).model_dump()


@router.get("/cart", response_model=ApiResponse)
def get_cart_recommendations(
    product_ids: List[UUID] = Query(alias="productIds"),
    limit: int = Query(default=8, ge=1, le=50),
):
    from app.services import recommendation_service

    results = recommendation_service.get_cart_recommendations(
        [str(pid) for pid in product_ids], limit,
    )
    return ApiResponse.ok(data=results).model_dump()


@router.post("/track", response_model=ApiResponse)
def track_interaction(
    request: TrackInteractionRequest,
    user_id: UUID = Header(alias="X-User-Id"),
):
    from app.services import interaction_service, trending_service

    uid = str(user_id)
    interaction_service.track_interaction(
        user_id=uid,
        product_id=request.product_id,
        interaction_type=request.interaction_type,
        session_id=request.session_id,
        metadata=request.metadata,
    )
    trending_service.record_interaction(
        product_id=request.product_id,
        category_id=None,
        interaction_type=request.interaction_type,
    )

    # Only invalidate personalized cache on high-signal events (weight >= 2.0).
    # VIEW (weight 1.0) is low-signal — let TTL (30min) handle freshness naturally.
    if request.interaction_type in ("PURCHASE", "ADD_TO_CART", "REVIEW", "WISHLIST"):
        invalidate_user_recommendations(uid)

    return ApiResponse.ok(message="Interaction tracked successfully").model_dump()
