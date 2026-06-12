import logging

from app.utils.db import execute_query, execute_update

logger = logging.getLogger(__name__)


def get_frequently_bought_together(product_id: str, limit: int = 10) -> list[dict]:
    """Get products frequently bought together with the given product."""
    rows = execute_query(
        """
        SELECT target_product_id, co_purchase_count, co_view_count,
               co_cart_count, association_score
        FROM product_associations
        WHERE source_product_id = %s
          AND association_score > 0
        ORDER BY association_score DESC
        LIMIT %s
        """,
        (product_id, limit),
    )

    results = []
    for row in rows:
        results.append({
            "productId": str(row["target_product_id"]),
            "coPurchaseCount": row["co_purchase_count"],
            "coViewCount": row["co_view_count"],
            "coCartCount": row["co_cart_count"],
            "associationScore": float(row["association_score"]),
        })

    logger.info(
        "Found %d frequently bought together products for %s", len(results), product_id,
    )
    return results


def get_associations_for_products(
    product_ids: list[str],
    exclude_ids: list[str] = None,
    limit: int = 10,
) -> list[dict]:
    """Get product associations for a list of source products, excluding specified products."""
    if not product_ids:
        return []

    if exclude_ids is None:
        exclude_ids = []

    rows = execute_query(
        """
        SELECT source_product_id, target_product_id, co_purchase_count,
               co_view_count, co_cart_count, association_score
        FROM product_associations
        WHERE source_product_id = ANY(%s)
          AND target_product_id != ALL(%s)
        ORDER BY association_score DESC
        LIMIT %s
        """,
        (product_ids, exclude_ids, limit),
    )

    results = []
    for row in rows:
        results.append({
            "sourceProductId": str(row["source_product_id"]),
            "productId": str(row["target_product_id"]),
            "coPurchaseCount": row["co_purchase_count"],
            "coViewCount": row["co_view_count"],
            "coCartCount": row["co_cart_count"],
            "associationScore": float(row["association_score"]),
        })

    logger.info(
        "Found %d associations for %d source products", len(results), len(product_ids),
    )
    return results


def recalculate_all_associations() -> int:
    """Recalculate association scores for all product associations."""
    count = execute_update(
        """
        UPDATE product_associations
        SET association_score = (
            co_purchase_count * 5.0 + co_cart_count * 3.0 + co_view_count * 1.0
        ),
        updated_at = NOW()
        """,
    )
    logger.info("Recalculated association scores for %d rows", count)
    return count


