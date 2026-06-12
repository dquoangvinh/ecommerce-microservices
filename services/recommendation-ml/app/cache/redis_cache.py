import json
import logging
from functools import wraps
from typing import Callable

import redis

from app.config import settings

logger = logging.getLogger(__name__)

_redis: redis.Redis | None = None

def init_redis():
    """Initialize the Redis connection."""
    global _redis
    if _redis is not None:
        return
    try:
        _redis = redis.Redis(
            host=settings.redis_host,
            port=settings.redis_port,
            decode_responses=True,
            socket_connect_timeout=2,
        )
        _redis.ping()
        logger.info("Redis connected at %s:%d", settings.redis_host, settings.redis_port)
    except redis.ConnectionError as e:
        logger.warning("Redis not available, caching disabled: %s", e)
        _redis = None


def close_redis():
    """Close the Redis connection."""
    global _redis
    if _redis is not None:
        _redis.close()
        _redis = None


def get_redis() -> redis.Redis | None:
    """Get the Redis client instance."""
    return _redis


def check_redis_connection() -> bool:
    """Check if Redis is reachable."""
    try:
        return _redis is not None and _redis.ping()
    except Exception:
        return False


def cached(prefix: str, ttl: int):
    """Decorator for caching function results in Redis.

    Args:
        prefix: Cache key prefix (e.g., "similar_products")
        ttl: Time-to-live in seconds
    """
    def decorator(func: Callable):
        @wraps(func)
        def wrapper(*args, **kwargs):
            if _redis is None:
                return func(*args, **kwargs)

            key_parts = [str(a) for a in args] + [f"{k}={v}" for k, v in sorted(kwargs.items())]
            cache_key = f"rec:{prefix}:{':'.join(key_parts)}"

            try:
                cached_value = _redis.get(cache_key)
                if cached_value is not None:
                    return json.loads(cached_value)
            except Exception as e:
                logger.debug("Cache read error for %s: %s", cache_key, e)

            result = func(*args, **kwargs)

            try:
                _redis.setex(cache_key, ttl, json.dumps(result, default=str))
            except Exception as e:
                logger.debug("Cache write error for %s: %s", cache_key, e)

            return result
        return wrapper
    return decorator


def invalidate(prefix: str):
    """Invalidate all cache keys with the given prefix using SCAN (non-blocking)."""
    if _redis is None:
        return
    try:
        pattern = f"rec:{prefix}:*"
        deleted = 0
        cursor = 0
        while True:
            cursor, keys = _redis.scan(cursor=cursor, match=pattern, count=100)
            if keys:
                _redis.delete(*keys)
                deleted += len(keys)
            if cursor == 0:
                break
        if deleted:
            logger.debug("Invalidated %d cache keys with prefix %s", deleted, prefix)
    except Exception as e:
        logger.debug("Cache invalidation error: %s", e)
