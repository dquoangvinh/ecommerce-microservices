import logging
import uuid

from app.cache.redis_cache import cached
from app.config import settings
from app.utils.db import execute_query, get_connection

logger = logging.getLogger(__name__)


def compute_item_popularity_map() -> dict[str, float]:
    """Compute a normalized popularity score (0..1) for each product.

    Popularity = interaction_weight sum across all users in the last 30 days.
    Used as a feature for the LightGBM reranker.
    """
    try:
        rows = execute_query(
            """
            SELECT product_id::text AS product_id,
                   SUM(interaction_weight) AS total_weight
            FROM user_interactions
            WHERE created_at > NOW() - INTERVAL '30 days'
            GROUP BY product_id
            """
        )
        if not rows:
            return {}
        max_w = max(float(r["total_weight"]) for r in rows) or 1.0
        return {str(r["product_id"]): float(r["total_weight"]) / max_w for r in rows}
    except Exception as e:
        logger.warning("Failed to compute item popularity map: %s", e)
        return {}


def record_interaction(
    product_id: str,
    category_id: str | None,
    interaction_type: str,
) -> None:
    """Record a trending interaction for a product on today's date.

    Upserts into ``trending_products`` and recalculates the trend score using the
    formula: purchase_count * 10.0 + cart_count * 5.0 + view_count * 1.0
    """
    view_inc = 1 if interaction_type == "VIEW" else 0
    purchase_inc = 1 if interaction_type == "PURCHASE" else 0
    cart_inc = 1 if interaction_type == "ADD_TO_CART" else 0

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO trending_products
                    (id, product_id, category_id, trend_date,
                     view_count, purchase_count, cart_count, trend_score,
                     created_at, updated_at)
                VALUES (%s, %s, %s, CURRENT_DATE,
                        %s, %s, %s,
                        (%s * 10.0 + %s * 5.0 + %s * 1.0),
                        NOW(), NOW())
                ON CONFLICT (product_id, trend_date) DO UPDATE SET
                    view_count = trending_products.view_count + %s,
                    purchase_count = trending_products.purchase_count + %s,
                    cart_count = trending_products.cart_count + %s,
                    trend_score = (
                        (trending_products.purchase_count + %s) * 10.0
                        + (trending_products.cart_count + %s) * 5.0
                        + (trending_products.view_count + %s) * 1.0
                    ),
                    updated_at = NOW()
                """,
                (
                    str(uuid.uuid4()),
                    product_id,
                    category_id,
                    # Initial counts
                    view_inc,
                    purchase_inc,
                    cart_inc,
                    # Initial score components
                    purchase_inc,
                    cart_inc,
                    view_inc,
                    # ON CONFLICT increments
                    view_inc,
                    purchase_inc,
                    cart_inc,
                    # Score recalculation increments
                    purchase_inc,
                    cart_inc,
                    view_inc,
                ),
            )
            conn.commit()

    # Trending caches use short TTLs (15min) — no need to invalidate on every
    # interaction. This avoids SCAN storms from high-traffic browse events.

    logger.debug(
        "Recorded trending interaction: product=%s type=%s",
        product_id,
        interaction_type,
    )


@cached("trending_today", settings.cache_trending_ttl)
def get_trending_today(limit: int = 20) -> list[dict]:
    """Return today's trending products ordered by trend score descending.

    Falls back to the most recent day that has data if today has no interactions yet.
    """
    rows = execute_query(
        """
        SELECT product_id, category_id, trend_date,
               view_count, purchase_count, cart_count, trend_score
        FROM trending_products
        WHERE trend_date = CURRENT_DATE
        ORDER BY trend_score DESC
        LIMIT %s
        """,
        (limit,),
    )

    # Fallback: if no data today, use the most recent day available
    if not rows:
        rows = execute_query(
            """
            SELECT product_id, category_id, trend_date,
                   view_count, purchase_count, cart_count, trend_score
            FROM trending_products
            WHERE trend_date = (
                SELECT MAX(trend_date) FROM trending_products
            )
            ORDER BY trend_score DESC
            LIMIT %s
            """,
            (limit,),
        )

    return [
        {
            "product_id": str(row["product_id"]),
            "category_id": str(row["category_id"]) if row["category_id"] else None,
            "trend_date": str(row["trend_date"]),
            "view_count": row["view_count"],
            "purchase_count": row["purchase_count"],
            "cart_count": row["cart_count"],
            "trend_score": float(row["trend_score"]),
        }
        for row in rows
    ]


@cached("trending_week", settings.cache_trending_ttl)
def get_trending_last_week(limit: int = 20, category_id: str | None = None) -> list[dict]:
    """Return trending products using weighted multi-window scoring.

    Uses a single SQL query with time-decay weights so recent interactions
    score higher while still drawing from older data when recent data is sparse:
      - Last 7 days:  weight 3.0
      - 8–30 days:    weight 1.5
      - Older:        weight 0.5

    Optionally filtered by category_id.
    """
    conditions = ["trend_date >= CURRENT_DATE - 90"]
    params: list = []

    if category_id:
        conditions.append("category_id = %s")
        params.append(category_id)

    where_clause = " AND ".join(conditions)
    params.append(limit)

    sql = f"""
        SELECT product_id, category_id,
               SUM(view_count) AS view_count,
               SUM(purchase_count) AS purchase_count,
               SUM(cart_count) AS cart_count,
               SUM(trend_score) AS trend_score,
               SUM(
                   trend_score * CASE
                       WHEN trend_date >= CURRENT_DATE - 7  THEN 3.0
                       WHEN trend_date >= CURRENT_DATE - 30 THEN 1.5
                       ELSE 0.5
                   END
               ) AS weighted_score
        FROM trending_products
        WHERE {where_clause}
        GROUP BY product_id, category_id
        ORDER BY weighted_score DESC
        LIMIT %s
    """
    rows = execute_query(sql, tuple(params))

    return [
        {
            "product_id": str(row["product_id"]),
            "category_id": str(row["category_id"]) if row["category_id"] else None,
            "trend_date": None,
            "view_count": int(row["view_count"]),
            "purchase_count": int(row["purchase_count"]),
            "cart_count": int(row["cart_count"]),
            "trend_score": float(row["trend_score"]),
        }
        for row in rows
    ]


