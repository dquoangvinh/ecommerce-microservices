"""
Transform crawled Tiki products into a Flyway migration SQL file.
Filters out irrelevant products, re-numbers IDs, generates clean SQL.

Usage: python scripts/generate_seed_migration.py
Input:  scripts/tiki_products.json
Output: services/product-service/src/main/resources/db/migration/V7__seed_real_products.sql
"""

import json
import re

INPUT_FILE = "scripts/tiki_products_merged.json"
OUTPUT_FILE = "services/product-service/src/main/resources/db/migration/V7__seed_real_products.sql"

# Keywords that indicate a product is NOT relevant to its category
IRRELEVANT_KEYWORDS = [
    "nước tẩy", "tẩy trang", "mỹ phẩm", "kem chống nắng",
    "sách", "truyện", "novel",
    "quần", "áo", "váy", "giày", "dép",
    "máy giặt", "tủ lạnh", "máy vắt cam", "bàn ủi",
    "thực phẩm", "bánh", "kẹo", "sữa",
    "đồ chơi", "combo 24 móc",
    "bộ sạc mppt", "năng lượng mặt trời",
    "máy bơm hơi ô tô", "tẩu sạc ô tô",
    "ổ khóa chống cắt", "master lock", "chốt khóa mật khẩu", "khóa cửa sổ",
    "ổ cắm chia điện", "ổ cắm chuyển đổi du lịch", "ổ cắm điện mẫu",
    "ổ cắm điện 4 lỗ", "energizer ổ cắm",
    "dây đeo cho amazfit",  # accessory not main product
    "công tắc hẹn giờ",
]

# Products to exclude by checking name patterns (case-insensitive)
EXCLUDE_PATTERNS = [
    r"kính cường lực.*dành c",  # phone screen protector in smartphone category
    r"ốp.*airpod",  # airpods cases in headphones category
    r"case.*airpod",
    r"bao case.*airpod",
    r"nút tai nghe thay thế",
    r"dây cao su.*garmin",  # watch straps
    r"cáp sạc thay thế.*garmin",
    r"dock sạc.*garmin",
    r"bàn phím.*bluetooth.*gấp",  # keyboard in laptop category
    r"tai nghe type c.*baseus",  # earphone in laptop category
    r"chuột led rgb.*gaming.*c8",  # mouse in laptop category
    r"giá đỡ laptop",  # laptop stand
    r"img chuột",  # broken product name
    r"ốp lưng samsung.*z fold",  # Z Fold case in tablet results
    r"nước tẩy",
    r"màn hình gaming.*xiaomi.*2026",  # monitor in laptop results
    r"màn hình gaming.*lg.*ultraGear.*24G",  # monitor in laptop results
    r"đồng hồ.*thông minh.*trẻ em",  # kids watch not smartwatch
    r"ốp độ lên 17",  # generic case
    r"bao da vải.*ipad",  # iPad cases in laptop results
    r"nệm ngủ",  # bedding
    r"sạc cho laptop",  # laptop charger (not laptop)
    r"sạc dành cho laptop",  # laptop charger
    r"chân đế đỡ laptop",  # laptop stand
    r"combo củ sạc",  # charger combo in phone results
    r"dây đeo cho amazfit",  # watch strap
    r"tặng thẻ nhớ.*camera",  # camera bundle with gift
    r"camera wifi.*thông minh.*kbvision",  # wrong smarthome category
    r"camera wifi.*thông minh.*ezviz",  # wrong smarthome category
    r"camera wifi.*thông minh.*5mp",  # wrong smarthome category
]


def is_relevant(product: dict) -> bool:
    """Check if a product is relevant to its category."""
    name_lower = product["name"].lower()

    # Check irrelevant keywords
    for keyword in IRRELEVANT_KEYWORDS:
        if keyword.lower() in name_lower:
            return False

    # Check exclude patterns
    for pattern in EXCLUDE_PATTERNS:
        if re.search(pattern, name_lower, re.IGNORECASE):
            return False

    # Price sanity check: tech products should be > 30,000 VND
    if product.get("price", 0) < 30000:
        return False

    return True


def escape_sql(text: str) -> str:
    """Escape single quotes for SQL."""
    if not text:
        return ""
    return text.replace("'", "''").replace("\x00", "")


def truncate(text: str, max_len: int) -> str:
    """Truncate text to max length."""
    if not text:
        return ""
    if len(text) <= max_len:
        return text
    return text[: max_len - 3] + "..."


def main():
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        products = json.load(f)

    print(f"Loaded {len(products)} products from {INPUT_FILE}")

    # Filter out irrelevant products
    filtered = [p for p in products if is_relevant(p)]
    removed = len(products) - len(filtered)
    print(f"Filtered out {removed} irrelevant products, {len(filtered)} remaining")

    # Re-number product IDs and deduplicate slugs
    seen_slugs = set()
    for i, p in enumerate(filtered, 1):
        p["db_id"] = f"30000000-0000-0000-0000-{i:012d}"
        slug = p["slug"][:120]
        if slug in seen_slugs:
            # Append tiki_id to make unique
            suffix = f"-{p.get('tiki_id', i)}"
            slug = slug[: 120 - len(suffix)] + suffix
        seen_slugs.add(slug)
        p["slug"] = slug

    # Group by category for summary
    from collections import Counter
    cat_counts = Counter(p["category_name"] for p in filtered)
    print("\nProducts by category:")
    for cat, count in sorted(cat_counts.items(), key=lambda x: -x[1]):
        print(f"  {cat}: {count}")

    # Generate SQL
    lines = []
    lines.append("-- =====================================================")
    lines.append("-- V7__seed_real_products.sql")
    lines.append(f"-- Real tech products from Tiki.vn ({len(filtered)} products)")
    lines.append("-- Source: Tiki public API, for educational/thesis use")
    lines.append("-- =====================================================")
    lines.append("")
    lines.append("-- Clean up old TechHub seed data")
    lines.append("DELETE FROM product_images WHERE product_id::text LIKE '30000000-0000-0000-0000-%';")
    lines.append("DELETE FROM product_categories WHERE product_id::text LIKE '30000000-0000-0000-0000-%';")
    lines.append("DELETE FROM reviews WHERE product_id::text LIKE '30000000-0000-0000-0000-%';")
    lines.append("DELETE FROM products WHERE id::text LIKE '30000000-0000-0000-0000-%';")
    lines.append("")

    # Group products by category for readability
    products_by_cat = {}
    for p in filtered:
        cat = p["category_name"]
        if cat not in products_by_cat:
            products_by_cat[cat] = []
        products_by_cat[cat].append(p)

    for cat_name, cat_products in products_by_cat.items():
        lines.append(f"-- =====================================================")
        lines.append(f"-- {cat_name} ({len(cat_products)} products)")
        lines.append(f"-- =====================================================")
        lines.append("")

        for p in cat_products:
            name = escape_sql(truncate(p["name"], 195))
            slug = p["slug"][:120]
            # Truncate BEFORE escaping to avoid cutting in middle of ''
            raw_desc = truncate(p.get("description", ""), 2000)
            raw_short = truncate(p.get("short_description", ""), 500)
            if not raw_short and raw_desc:
                raw_short = truncate(raw_desc, 200)
            desc = escape_sql(raw_desc)
            short_desc = escape_sql(raw_short)
            # For the short_description column (varchar 500), truncate raw first
            short_desc_col = escape_sql(truncate(raw_short, 490))
            sku = escape_sql(p["sku"])
            price = f"{p['price']:.2f}"
            compare_price = f"{p['compare_at_price']:.2f}"
            cost_price = f"{p['cost_price']:.2f}"
            featured = "true" if p.get("featured", False) else "false"

            lines.append(
                f"INSERT INTO products (id, name, slug, description, short_description, sku, "
                f"price, compare_at_price, cost_price, status, featured, weight, weight_unit, "
                f"average_rating, review_count, is_deleted) VALUES"
            )
            lines.append(
                f"  ('{p['db_id']}', '{name}', '{slug}', "
                f"'{desc}', '{short_desc_col}', '{sku}', "
                f"{price}, {compare_price}, {cost_price}, "
                f"'ACTIVE', {featured}, 0.500, 'kg', "
                f"{p.get('rating', 0)}, {p.get('review_count', 0)}, false);"
            )
            lines.append("")

        # Category associations (individual INSERTs for resilience)
        lines.append(f"-- {cat_name} -> category associations")
        cat_id = cat_products[0]["db_category_id"]
        for p in cat_products:
            lines.append(
                f"INSERT INTO product_categories (product_id, category_id) VALUES "
                f"('{p['db_id']}', '{cat_id}');"
            )
        lines.append("")

    # Product images
    lines.append("-- =====================================================")
    lines.append("-- PRODUCT IMAGES")
    lines.append("-- =====================================================")
    lines.append("")
    for p in filtered:
        img_url = p.get("thumbnail_url", "")
        if not img_url and p.get("images"):
            img_url = p["images"][0]
        if img_url:
            img_url_escaped = escape_sql(img_url)
            alt_text = escape_sql(truncate(p["name"], 200))
            lines.append(
                f"INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary, is_deleted) VALUES"
            )
            lines.append(
                f"  ('{p['db_id']}', '{img_url_escaped}', '{alt_text}', 0, true, false);"
            )

            # Add additional images if available
            for idx, extra_img in enumerate(p.get("images", [])[1:4], 1):
                extra_img_escaped = escape_sql(extra_img)
                lines.append(
                    f"INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary, is_deleted) VALUES"
                )
                lines.append(
                    f"  ('{p['db_id']}', '{extra_img_escaped}', '{alt_text}', {idx}, false, false);"
                )

    lines.append("")
    lines.append(f"-- Total: {len(filtered)} products with images and category associations")

    sql = "\n".join(lines)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write(sql)

    print(f"\nGenerated migration: {OUTPUT_FILE}")
    print(f"Total products: {len(filtered)}")

    # Also save the cleaned JSON for later use (interaction generation)
    cleaned_json = "scripts/tiki_products_cleaned.json"
    with open(cleaned_json, "w", encoding="utf-8") as f:
        json.dump(filtered, f, ensure_ascii=False, indent=2)
    print(f"Cleaned JSON saved: {cleaned_json}")


if __name__ == "__main__":
    main()
