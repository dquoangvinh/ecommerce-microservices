import json
import logging
import uuid
from datetime import datetime, timezone

from app.utils.db import get_connection, execute_query, execute_one, execute_update

logger = logging.getLogger(__name__)

INTERACTION_WEIGHTS = {
    "VIEW": 1.0,
    "SEARCH_CLICK": 1.5,
    "WISHLIST": 2.0,
    "ADD_TO_CART": 3.0,
    "REVIEW": 4.0,
    "PURCHASE": 5.0,
}


def track_interaction(
    user_id: str,
    product_id: str,
    interaction_type: str,
    session_id: str = None,
    metadata: dict = None,
) -> None:
    """Track a user interaction with a product."""
    weight = INTERACTION_WEIGHTS.get(interaction_type, 1.0)

    logger.info(
        "Tracking interaction: user=%s product=%s type=%s weight=%s",
        user_id, product_id, interaction_type, weight,
    )

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO user_interactions
                    (id, user_id, product_id, interaction_type, interaction_weight,
                     session_id, metadata, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s)
                """,
                (
                    str(uuid.uuid4()),
                    user_id,
                    product_id,
                    interaction_type,
                    weight,
                    session_id,
                    json.dumps(metadata) if metadata else None,
                    datetime.now(timezone.utc),
                ),
            )
            conn.commit()

    # Update associations based on interaction type
    if interaction_type == "VIEW":
        _update_view_associations(user_id, product_id)
    elif interaction_type == "ADD_TO_CART":
        _update_cart_associations(user_id, product_id)


def track_purchase(user_id: str, product_ids: list[str]) -> None:
    """Track purchase interactions for multiple products and record co-purchase associations."""
    now = datetime.now(timezone.utc)

    with get_connection() as conn:
        with conn.cursor() as cur:
            # Insert PURCHASE interaction for each product
            for product_id in product_ids:
                cur.execute(
                    """
                    INSERT INTO user_interactions
                        (id, user_id, product_id, interaction_type, interaction_weight,
                         session_id, metadata, created_at)
                    VALUES (%s, %s, %s, 'PURCHASE', %s, NULL, NULL, %s)
                    """,
                    (
                        str(uuid.uuid4()),
                        user_id,
                        product_id,
                        INTERACTION_WEIGHTS["PURCHASE"],
                        now,
                    ),
                )

            # Record co-purchase associations for each pair of products
            for i in range(len(product_ids)):
                for j in range(len(product_ids)):
                    if i == j:
                        continue
                    source_id = product_ids[i]
                    target_id = product_ids[j]
                    cur.execute(
                        """
                        INSERT INTO product_associations
                            (id, source_product_id, target_product_id,
                             co_purchase_count, co_view_count, co_cart_count,
                             association_score, created_at, updated_at)
                        VALUES (%s, %s, %s, 1, 0, 0, 5.0, NOW(), NOW())
                        ON CONFLICT (source_product_id, target_product_id)
                        DO UPDATE SET
                            co_purchase_count = product_associations.co_purchase_count + 1,
                            association_score = (
                                (product_associations.co_purchase_count + 1) * 5.0
                                + product_associations.co_cart_count * 3.0
                                + product_associations.co_view_count * 1.0
                            ),
                            updated_at = NOW()
                        """,
                        (str(uuid.uuid4()), source_id, target_id),
                    )

            conn.commit()

    logger.info(
        "Tracked purchase for user %s with %d products", user_id, len(product_ids),
    )


def get_recently_viewed_products(user_id: str, limit: int = 10) -> list[str]:
    """Get recently viewed product IDs for a user."""
    rows = execute_query(
        """
        SELECT product_id
        FROM user_interactions
        WHERE user_id = %s AND interaction_type = 'VIEW'
        GROUP BY product_id
        ORDER BY MAX(created_at) DESC
        LIMIT %s
        """,
        (user_id, limit),
    )
    return [str(row["product_id"]) for row in rows]


def get_recently_purchased_products(user_id: str, limit: int = 10) -> list[str]:
    """Get recently purchased product IDs for a user."""
    rows = execute_query(
        """
        SELECT product_id
        FROM user_interactions
        WHERE user_id = %s AND interaction_type = 'PURCHASE'
        GROUP BY product_id
        ORDER BY MAX(created_at) DESC
        LIMIT %s
        """,
        (user_id, limit),
    )
    return [str(row["product_id"]) for row in rows]


def _update_view_associations(user_id: str, product_id: str) -> None:
    """Record co-view associations between the new product and recently viewed products."""
    recent_views = execute_query(
        """
        SELECT DISTINCT product_id
        FROM user_interactions
        WHERE user_id = %s
          AND interaction_type = 'VIEW'
          AND product_id != %s
        ORDER BY product_id
        LIMIT 10
        """,
        (user_id, product_id),
    )

    if not recent_views:
        return

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                for row in recent_views:
                    other_product_id = str(row["product_id"])

                    # Record association in both directions
                    for source, target in [
                        (product_id, other_product_id),
                        (other_product_id, product_id),
                    ]:
                        cur.execute(
                            """
                            INSERT INTO product_associations
                                (id, source_product_id, target_product_id,
                                 co_view_count, co_purchase_count, co_cart_count,
                                 association_score, created_at, updated_at)
                            VALUES (%s, %s, %s, 1, 0, 0, 1.0, NOW(), NOW())
                            ON CONFLICT (source_product_id, target_product_id)
                            DO UPDATE SET
                                co_view_count = product_associations.co_view_count + 1,
                                association_score = (
                                    product_associations.co_purchase_count * 5.0
                                    + product_associations.co_cart_count * 3.0
                                    + (product_associations.co_view_count + 1) * 1.0
                                ),
                                updated_at = NOW()
                            """,
                            (str(uuid.uuid4()), source, target),
                        )

                conn.commit()
    except Exception as e:
        logger.error("Failed to update view associations: %s", str(e))


def _update_cart_associations(user_id: str, product_id: str) -> None:
    """Record co-cart associations between the new product and other products in user's cart history."""
    recent_carts = execute_query(
        """
        SELECT DISTINCT product_id
        FROM user_interactions
        WHERE user_id = %s
          AND interaction_type = 'ADD_TO_CART'
          AND product_id != %s
        ORDER BY product_id
        LIMIT 10
        """,
        (user_id, product_id),
    )

    if not recent_carts:
        return

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                for row in recent_carts:
                    other_product_id = str(row["product_id"])

                    # Record association in both directions
                    for source, target in [
                        (product_id, other_product_id),
                        (other_product_id, product_id),
                    ]:
                        cur.execute(
                            """
                            INSERT INTO product_associations
                                (id, source_product_id, target_product_id,
                                 co_cart_count, co_purchase_count, co_view_count,
                                 association_score, created_at, updated_at)
                            VALUES (%s, %s, %s, 1, 0, 0, 3.0, NOW(), NOW())
                            ON CONFLICT (source_product_id, target_product_id)
                            DO UPDATE SET
                                co_cart_count = product_associations.co_cart_count + 1,
                                association_score = (
                                    product_associations.co_purchase_count * 5.0
                                    + (product_associations.co_cart_count + 1) * 3.0
                                    + product_associations.co_view_count * 1.0
                                ),
                                updated_at = NOW()
                            """,
                            (str(uuid.uuid4()), source, target),
                        )

                conn.commit()
    except Exception as e:
        logger.error("Failed to update cart associations: %s", str(e))
