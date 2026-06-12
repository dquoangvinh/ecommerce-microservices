import logging

from app.cache.redis_cache import cached
from app.config import settings
from app.services.association_service import (
    get_associations_for_products,
    get_frequently_bought_together,
)
from app.services.embedding_service import (
    find_similar_in_category,
    find_similar_products,
)
from app.services.hybrid_combiner import combine as hybrid_combine
from app.services.interaction_service import (
    get_recently_purchased_products,
    get_recently_viewed_products,
)
from app.services.trending_service import get_trending_last_week
from app.utils.db import execute_one, execute_query

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Category complementarity map (cross-sell logic)
# Maps each category to the categories whose products are typically bought
# together with it. Based on real e-commerce purchasing patterns.
# Category IDs follow: 20000000-0000-0000-0000-0000000000XX
# ---------------------------------------------------------------------------
_CID = "20000000-0000-0000-0000-"

CATEGORY_COMPLEMENTS: dict[str, list[str]] = {
    # Smartphone → Cases, Chargers/Cables, Headphones, Smartwatch
    f"{_CID}000000000001": [f"{_CID}000000000003", f"{_CID}000000000004", f"{_CID}000000000009", f"{_CID}000000000012"],
    # Tablet → Cases, Chargers/Cables, Headphones
    f"{_CID}000000000002": [f"{_CID}000000000003", f"{_CID}000000000004", f"{_CID}000000000009"],
    # Cases → Smartphone, Chargers/Cables
    f"{_CID}000000000003": [f"{_CID}000000000001", f"{_CID}000000000004"],
    # Chargers/Cables → Smartphone, Laptop, Tablet
    f"{_CID}000000000004": [f"{_CID}000000000001", f"{_CID}000000000005", f"{_CID}000000000002"],
    # Laptop → Monitor, Headphones, Mouse/Stand (in Laptop cat), Chargers
    f"{_CID}000000000005": [f"{_CID}000000000007", f"{_CID}000000000009", f"{_CID}000000000004", f"{_CID}000000000015"],
    # Monitor → Laptop, Gaming accessories
    f"{_CID}000000000007": [f"{_CID}000000000005", f"{_CID}000000000015"],
    # Headphones → Smartphone, Speakers, Smartwatch
    f"{_CID}000000000009": [f"{_CID}000000000001", f"{_CID}000000000010", f"{_CID}000000000012"],
    # Speakers → Headphones, Smartphone
    f"{_CID}000000000010": [f"{_CID}000000000009", f"{_CID}000000000001"],
    # Smartwatch → Smartphone, Headphones
    f"{_CID}000000000012": [f"{_CID}000000000001", f"{_CID}000000000009"],
    # Gaming accessories → Monitor, Laptop
    f"{_CID}000000000015": [f"{_CID}000000000007", f"{_CID}000000000005"],
    # Camera → Smart home devices
    f"{_CID}000000000017": [f"{_CID}000000000019"],
    # Smart home devices → Camera
    f"{_CID}000000000019": [f"{_CID}000000000017"],
}


def _collect_recent_category_ids(product_ids: list[str]) -> set[str]:
    """Collect category IDs from a list of recently interacted products.

    Used as a feature for the LightGBM reranker — items in categories the
    user recently engaged with should be ranked higher.
    """
    if not product_ids:
        return set()
    rows = execute_query(
        """
        SELECT DISTINCT category_id::text AS category_id
        FROM product_embeddings
        WHERE product_id::text = ANY(%s) AND category_id IS NOT NULL
        """,
        (product_ids,),
    )
    return {str(r["category_id"]) for r in rows if r.get("category_id")}


def _lookup_product_info(product_id: str) -> dict | None:
    """Look up product metadata from the product_embeddings table."""
    return execute_one(
        "SELECT product_name, category_id, category_name "
        "FROM product_embeddings WHERE product_id = %s AND status = 'COMPLETED'",
        (product_id,),
    )


# ---------------------------------------------------------------------------
# 1. Similar products
# ---------------------------------------------------------------------------

@cached("similar_products", settings.cache_similar_products_ttl)
def get_similar(product_id: str, limit: int = 10) -> list[dict]:
    """Return products similar to the given product based on content embeddings."""
    similar = find_similar_products(product_id, top_k=limit)

    return [
        {
            "product_id": item["productId"],
            "product_name": item.get("productName", ""),
            "category_id": item.get("categoryId"),
            "category_name": item.get("categoryName", ""),
            "score": float(item.get("similarity", 0.0)),
            "reason": "Content-based similarity",
        }
        for item in similar
    ]


# ---------------------------------------------------------------------------
# 2. Personalized recommendations (hybrid)
# ---------------------------------------------------------------------------

@cached("user_recommendations", settings.cache_user_recommendations_ttl)
def get_personalized(user_id: str, limit: int = 10) -> list[dict]:
    """Generate personalized recommendations for a user using hybrid combining.

    Steps:
        1. Gather user history (purchased + viewed product IDs).
        2. Collaborative filtering via BPR prediction service.
        3. Association-based recs from purchased products.
        4. Content-based recs from viewed products.
        5. Combine via hybrid combiner.
        6. Fallback to trending if not enough results.
    """
    # Step 1 -- user history
    purchased_ids = get_recently_purchased_products(user_id, limit=20)
    viewed_ids = get_recently_viewed_products(user_id, limit=20)
    all_interacted_ids = list(set(purchased_ids + viewed_ids))

    # Step 2 -- collaborative filtering
    collab_recs: list[dict] = []
    try:
        from app.main import prediction_service  # noqa: WPS433

        predictions = prediction_service.get_predictions(user_id, limit * 2)
        for pred in predictions:
            pid = pred["product_id"]
            row = _lookup_product_info(pid)
            if row:
                collab_recs.append({
                    "product_id": pid,
                    "product_name": row["product_name"] or "",
                    "category_id": str(row["category_id"]) if row["category_id"] else None,
                    "category_name": row["category_name"] or "",
                    "score": float(pred.get("score", 0.0)),
                    "reason": "AI collaborative filtering",
                })
    except Exception as e:
        logger.warning("Collaborative filtering unavailable: %s", e)

    # Step 3 -- association-based recs from purchased products
    assoc_recs: list[dict] = []
    if purchased_ids:
        associations = get_associations_for_products(
            purchased_ids, exclude_ids=all_interacted_ids, limit=limit * 2,
        )
        for assoc in associations:
            pid = assoc["productId"]
            row = _lookup_product_info(pid)
            assoc_recs.append({
                "product_id": pid,
                "product_name": row["product_name"] if row else "",
                "category_id": str(row["category_id"]) if row and row["category_id"] else None,
                "category_name": row["category_name"] if row else "",
                "score": float(assoc.get("associationScore", 0.0)),
                "reason": "Frequently bought together",
            })

    # Step 4 -- content-based recs from viewed products
    content_recs: list[dict] = []
    seen_product_ids: set[str] = set(all_interacted_ids)
    for viewed_id in viewed_ids[:5]:  # limit to top 5 to avoid excessive queries
        similar = find_similar_products(viewed_id, top_k=limit)
        for item in similar:
            pid = item["productId"]
            if pid in seen_product_ids:
                continue
            seen_product_ids.add(pid)
            content_recs.append({
                "product_id": pid,
                "product_name": item.get("productName", ""),
                "category_id": item.get("categoryId"),
                "category_name": item.get("categoryName", ""),
                "score": float(item.get("similarity", 0.0)),
                "reason": "Content-based similarity",
            })

    # Step 5 -- hybrid combine (two-stage: retrieval -> LightGBM rerank)
    from app.services.trending_service import compute_item_popularity_map
    item_popularity = compute_item_popularity_map()
    recent_category_ids = _collect_recent_category_ids(all_interacted_ids)

    results = hybrid_combine(
        content_recs,
        collab_recs,
        assoc_recs,
        limit,
        user_interaction_count=len(all_interacted_ids),
        item_popularity=item_popularity,
        recent_category_ids=recent_category_ids,
    )

    # Step 6 -- fallback to trending when not enough results.
    # Use weekly trending (multi-window) instead of today-only so that
    # cold-start users always receive a meaningful set of products.
    if len(results) < limit:
        existing_ids = {r["product_id"] for r in results}
        trending = get_trending_last_week(limit=limit)
        for trend in trending:
            if len(results) >= limit:
                break
            pid = trend["product_id"]
            if pid in existing_ids:
                continue
            existing_ids.add(pid)
            row = _lookup_product_info(pid)
            results.append({
                "product_id": pid,
                "product_name": row["product_name"] if row else "",
                "category_id": str(row["category_id"]) if row and row["category_id"] else None,
                "category_name": row["category_name"] if row else "",
                "score": float(trend.get("trend_score", 0.0)),
                "reason": "Trending product",
            })

    logger.info(
        "Generated %d personalized recommendations for user %s "
        "(collab=%d, content=%d, assoc=%d)",
        len(results), user_id, len(collab_recs), len(content_recs), len(assoc_recs),
    )

    return results


# ---------------------------------------------------------------------------
# 3. Frequently bought together
# ---------------------------------------------------------------------------

@cached("bought_together", settings.cache_frequently_bought_ttl)
def get_bought_together(product_id: str, limit: int = 10) -> list[dict]:
    """Return products frequently bought together with the given product."""
    associations = get_frequently_bought_together(product_id, limit=limit)

    results = []
    for assoc in associations:
        pid = assoc["productId"]
        row = _lookup_product_info(pid)
        results.append({
            "product_id": pid,
            "product_name": row["product_name"] if row else "",
            "category_id": str(row["category_id"]) if row and row["category_id"] else None,
            "category_name": row["category_name"] if row else "",
            "score": float(assoc.get("associationScore", 0.0)),
            "co_purchase_count": assoc.get("coPurchaseCount", 0),
            "reason": "Frequently bought together",
        })

    return results


# ---------------------------------------------------------------------------
# 4. Cart recommendations
# ---------------------------------------------------------------------------

def _get_cart_category_ids(product_ids: list[str]) -> list[str]:
    """Get category IDs for products in the cart."""
    categories = set()
    for pid in product_ids:
        row = _lookup_product_info(pid)
        if row and row["category_id"]:
            categories.add(str(row["category_id"]))
    return list(categories)


def _get_complementary_category_ids(cart_category_ids: list[str]) -> list[str]:
    """Get complementary category IDs based on the category complementarity map."""
    complements = set()
    for cat_id in cart_category_ids:
        for comp_cat in CATEGORY_COMPLEMENTS.get(cat_id, []):
            if comp_cat not in cart_category_ids:
                complements.add(comp_cat)
    return list(complements)


def get_cart_recommendations(product_ids: list[str], limit: int = 10) -> list[dict]:
    """Return cross-sell recommendations based on the current cart contents.

    Uses a 3-step fallback chain (production best practice):
      1. Association rules (co-purchase data) — strongest signal
      2. Category complementarity (popular items in complementary categories)
      3. Trending products — last resort
    """
    if not product_ids:
        return []

    results: list[dict] = []
    seen_ids: set[str] = set(product_ids)

    def _add(pid: str, name: str, cat_id: str | None, cat_name: str, score: float, reason: str) -> bool:
        if pid in seen_ids or len(results) >= limit:
            return False
        seen_ids.add(pid)
        results.append({
            "product_id": pid,
            "product_name": name,
            "category_id": cat_id,
            "category_name": cat_name,
            "score": score,
            "reason": reason,
        })
        return True

    # ── Step 1: Association rules (co-purchase) ──
    associations = get_associations_for_products(
        product_ids, exclude_ids=product_ids, limit=limit,
    )
    for assoc in associations:
        pid = assoc["productId"]
        row = _lookup_product_info(pid)
        _add(
            pid,
            row["product_name"] if row else "",
            str(row["category_id"]) if row and row["category_id"] else None,
            row["category_name"] if row else "",
            float(assoc.get("associationScore", 0.0)),
            "Frequently bought together",
        )

    # ── Step 2: Category complementarity (popular in complementary categories) ──
    if len(results) < limit:
        cart_cats = _get_cart_category_ids(product_ids)
        comp_cats = _get_complementary_category_ids(cart_cats)

        for comp_cat_id in comp_cats:
            if len(results) >= limit:
                break
            trending_in_cat = get_trending_last_week(
                limit=limit, category_id=comp_cat_id,
            )
            for trend in trending_in_cat:
                pid = trend["product_id"]
                row = _lookup_product_info(pid)
                _add(
                    pid,
                    row["product_name"] if row else "",
                    str(row["category_id"]) if row and row["category_id"] else None,
                    row["category_name"] if row else "",
                    float(trend.get("trend_score", 0.0)),
                    "Popular in related category",
                )

    # ── Step 3: Trending products (last resort) ──
    if len(results) < limit:
        trending = get_trending_last_week(limit=limit)
        for trend in trending:
            pid = trend["product_id"]
            row = _lookup_product_info(pid)
            _add(
                pid,
                row["product_name"] if row else "",
                str(row["category_id"]) if row and row["category_id"] else None,
                row["category_name"] if row else "",
                float(trend.get("trend_score", 0.0)),
                "Trending product",
            )

    logger.info(
        "Generated %d cart recommendations for %d products "
        "(assoc=%d, comp+trend=%d)",
        len(results), len(product_ids),
        len(associations), len(results) - len(associations),
    )
    return results


# ---------------------------------------------------------------------------
# 5. Category recommendations
# ---------------------------------------------------------------------------

@cached("category_recommendations", settings.cache_category_recommendations_ttl)
def get_by_category(category_id: str, limit: int = 10) -> list[dict]:
    """Return recommendations within a specific product category.

    For each product in the category, find similar products in the same category,
    then merge, deduplicate, and sort by score.
    """
    # Get products that belong to this category
    category_products = execute_query(
        """
        SELECT product_id, product_name, category_id, category_name
        FROM product_embeddings
        WHERE category_id = %s AND status = 'COMPLETED'
        """,
        (category_id,),
    )

    if not category_products:
        return []

    # For each product, find similar products in the same category
    merged: dict[str, dict] = {}
    source_ids = {str(row["product_id"]) for row in category_products}

    for row in category_products[:5]:  # limit source products to avoid excessive queries
        pid = str(row["product_id"])
        similar = find_similar_in_category(pid, category_id, top_k=limit)
        for item in similar:
            target_pid = item["productId"]
            # Skip products that are already in the source set
            if target_pid in source_ids and target_pid in merged:
                continue
            score = float(item.get("similarity", 0.0))
            if target_pid not in merged or score > merged[target_pid]["score"]:
                merged[target_pid] = {
                    "product_id": target_pid,
                    "product_name": item.get("productName", ""),
                    "category_id": item.get("categoryId"),
                    "category_name": item.get("categoryName", ""),
                    "score": score,
                    "reason": "Category recommendation",
                }

    # Sort by score descending and limit
    results = sorted(merged.values(), key=lambda x: x["score"], reverse=True)
    return results[:limit]


# ---------------------------------------------------------------------------
# 7. Recently viewed
# ---------------------------------------------------------------------------

@cached("recently_viewed", settings.cache_recently_viewed_ttl)
def get_recently_viewed(user_id: str, limit: int = 10) -> list[dict]:
    """Return recently viewed products for a user with full product info."""
    viewed_ids = get_recently_viewed_products(user_id, limit=limit)

    results = []
    for pid in viewed_ids:
        row = _lookup_product_info(pid)
        if row:
            results.append({
                "product_id": pid,
                "product_name": row["product_name"] or "",
                "category_id": str(row["category_id"]) if row["category_id"] else None,
                "category_name": row["category_name"] or "",
                "score": 0.0,
                "reason": "Recently viewed",
            })

    return results


