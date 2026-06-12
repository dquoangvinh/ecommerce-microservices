"""
Crawl real tech products from Tiki.vn public API for thesis seed data.
Usage: python scripts/crawl_tiki_products.py
Output: scripts/tiki_products.json
"""

import json
import re
import time
import uuid
import requests

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}
BASE_URL = "https://tiki.vn/api/v2/products"

# Category mapping: search query -> (target count, DB category UUID)
# DB category UUIDs from V3__update_electronics_categories.sql
CATEGORY_MAP = {
    "Smartphone": {
        "queries": ["iphone", "samsung galaxy", "xiaomi redmi", "oppo", "vivo"],
        "limit_per_query": 8,
        "db_category_id": "20000000-0000-0000-0000-000000000001",
    },
    "Máy tính bảng": {
        "queries": ["ipad", "samsung galaxy tab", "xiaomi pad"],
        "limit_per_query": 5,
        "db_category_id": "20000000-0000-0000-0000-000000000002",
    },
    "Ốp lưng & Bao da": {
        "queries": ["op lung iphone", "op lung samsung"],
        "limit_per_query": 8,
        "db_category_id": "20000000-0000-0000-0000-000000000003",
    },
    "Sạc & Cáp": {
        "queries": ["sac nhanh gan", "cap sac type c", "sac du phong"],
        "limit_per_query": 7,
        "db_category_id": "20000000-0000-0000-0000-000000000004",
    },
    "Laptop": {
        "queries": ["laptop macbook", "laptop dell", "laptop asus", "laptop lenovo", "laptop gaming"],
        "limit_per_query": 6,
        "db_category_id": "20000000-0000-0000-0000-000000000005",
    },
    "Màn hình": {
        "queries": ["man hinh may tinh", "man hinh gaming"],
        "limit_per_query": 8,
        "db_category_id": "20000000-0000-0000-0000-000000000007",
    },
    "Tai nghe": {
        "queries": ["tai nghe bluetooth", "tai nghe chup tai", "airpods"],
        "limit_per_query": 7,
        "db_category_id": "20000000-0000-0000-0000-000000000009",
    },
    "Loa": {
        "queries": ["loa bluetooth jbl", "loa bluetooth sony", "soundbar"],
        "limit_per_query": 7,
        "db_category_id": "20000000-0000-0000-0000-000000000010",
    },
    "Smartwatch": {
        "queries": ["apple watch", "samsung galaxy watch", "garmin", "xiaomi watch"],
        "limit_per_query": 4,
        "db_category_id": "20000000-0000-0000-0000-000000000012",
    },
    "Phụ kiện Gaming": {
        "queries": ["ban phim co gaming", "chuot gaming", "tay cam choi game"],
        "limit_per_query": 6,
        "db_category_id": "20000000-0000-0000-0000-000000000015",
    },
    "Camera": {
        "queries": ["camera an ninh wifi", "camera ip"],
        "limit_per_query": 6,
        "db_category_id": "20000000-0000-0000-0000-000000000017",
    },
    "Smarthome": {
        "queries": ["o cam thong minh", "khoa cua van tay", "den thong minh"],
        "limit_per_query": 5,
        "db_category_id": "20000000-0000-0000-0000-000000000019",
    },
}


def slugify(text: str) -> str:
    """Convert Vietnamese text to URL slug."""
    # Vietnamese character mapping
    vn_map = {
        "à": "a", "á": "a", "ả": "a", "ã": "a", "ạ": "a",
        "ă": "a", "ằ": "a", "ắ": "a", "ẳ": "a", "ẵ": "a", "ặ": "a",
        "â": "a", "ầ": "a", "ấ": "a", "ẩ": "a", "ẫ": "a", "ậ": "a",
        "đ": "d",
        "è": "e", "é": "e", "ẻ": "e", "ẽ": "e", "ẹ": "e",
        "ê": "e", "ề": "e", "ế": "e", "ể": "e", "ễ": "e", "ệ": "e",
        "ì": "i", "í": "i", "ỉ": "i", "ĩ": "i", "ị": "i",
        "ò": "o", "ó": "o", "ỏ": "o", "õ": "o", "ọ": "o",
        "ô": "o", "ồ": "o", "ố": "o", "ổ": "o", "ỗ": "o", "ộ": "o",
        "ơ": "o", "ờ": "o", "ớ": "o", "ở": "o", "ỡ": "o", "ợ": "o",
        "ù": "u", "ú": "u", "ủ": "u", "ũ": "u", "ụ": "u",
        "ư": "u", "ừ": "u", "ứ": "u", "ử": "u", "ữ": "u", "ự": "u",
        "ỳ": "y", "ý": "y", "ỷ": "y", "ỹ": "y", "ỵ": "y",
    }
    text = text.lower()
    for vn_char, ascii_char in vn_map.items():
        text = text.replace(vn_char, ascii_char)
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    text = re.sub(r"[\s-]+", "-", text).strip("-")
    return text[:120]


def clean_product_name(name: str) -> str:
    """Remove common suffixes like '- Hàng chính hãng' from product names."""
    patterns = [
        r"\s*-\s*Hàng [Cc]hính [Hh]ãng\s*$",
        r"\s*-\s*Chính [Hh]ãng\s*$",
        r"\s*\([Hh]àng [Cc]hính [Hh]ãng\)\s*$",
        r"\s*-\s*Bảo [Hh]ành \d+ [Tt]háng\s*$",
    ]
    for p in patterns:
        name = re.sub(p, "", name)
    return name.strip()


def fetch_products_by_search(query: str, limit: int = 10) -> list[dict]:
    """Fetch products from Tiki search API."""
    products = []
    page = 1
    while len(products) < limit:
        url = f"{BASE_URL}?limit=40&page={page}&q={query}&sort=top_seller"
        try:
            r = requests.get(url, headers=HEADERS, timeout=15)
            r.raise_for_status()
            data = r.json()
            items = data.get("data", [])
            if not items:
                break
            for item in items:
                if len(products) >= limit:
                    break
                # Filter: must have price > 0 and be available
                if item.get("price", 0) <= 0:
                    continue
                products.append(item)
            page += 1
            time.sleep(0.8)
        except Exception as e:
            print(f"  Error fetching '{query}' page {page}: {e}")
            break
    return products


def fetch_product_detail(product_id: int) -> dict | None:
    """Fetch full product details including description and specs."""
    url = f"{BASE_URL}/{product_id}"
    try:
        r = requests.get(url, headers=HEADERS, timeout=15)
        r.raise_for_status()
        return r.json()
    except Exception as e:
        print(f"  Error fetching detail for {product_id}: {e}")
        return None


def strip_html(html: str) -> str:
    """Remove HTML tags from description."""
    if not html:
        return ""
    text = re.sub(r"<[^>]+>", " ", html)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:2000]


def main():
    all_products = []
    seen_ids = set()
    product_counter = 0

    print("=== Crawling Tiki.vn Tech Products ===\n")

    for category_name, config in CATEGORY_MAP.items():
        print(f"\n--- {category_name} ---")
        category_products = []

        for query in config["queries"]:
            if len(category_products) >= config["limit_per_query"] * len(config["queries"]):
                break
            print(f"  Searching: '{query}'...")
            items = fetch_products_by_search(query, config["limit_per_query"])

            for item in items:
                tiki_id = item["id"]
                if tiki_id in seen_ids:
                    continue
                seen_ids.add(tiki_id)

                product_counter += 1
                db_id = f"30000000-0000-0000-0000-{product_counter:012d}"

                name = clean_product_name(item["name"])
                slug = slugify(name)

                # Fetch detail for description
                detail = fetch_product_detail(tiki_id)
                time.sleep(0.5)

                description = ""
                short_description = ""
                images = []
                brand_name = item.get("brand_name", "")

                if detail:
                    description = strip_html(detail.get("description", ""))
                    short_description = detail.get("short_description", "")[:500]
                    if not short_description:
                        short_description = description[:200]
                    raw_images = detail.get("images", [])
                    for img in raw_images[:5]:
                        img_url = img.get("base_url") or img.get("large_url") or img.get("medium_url", "")
                        if img_url:
                            images.append(img_url)
                    if not brand_name:
                        brand = detail.get("brand", {})
                        if isinstance(brand, dict):
                            brand_name = brand.get("name", "")

                if not images and item.get("thumbnail_url"):
                    images = [item["thumbnail_url"]]

                product_data = {
                    "db_id": db_id,
                    "tiki_id": tiki_id,
                    "name": name,
                    "slug": slug,
                    "description": description,
                    "short_description": short_description,
                    "sku": f"TIKI-{tiki_id}",
                    "price": item.get("price", 0),
                    "compare_at_price": item.get("original_price", item.get("price", 0)),
                    "cost_price": int(item.get("price", 0) * 0.7),
                    "brand": brand_name,
                    "rating": item.get("rating_average", 0),
                    "review_count": item.get("review_count", 0),
                    "quantity_sold": item.get("quantity_sold", {}).get("value", 0),
                    "category_name": category_name,
                    "db_category_id": config["db_category_id"],
                    "images": images,
                    "thumbnail_url": item.get("thumbnail_url", ""),
                    "featured": item.get("quantity_sold", {}).get("value", 0) > 100,
                }

                category_products.append(product_data)
                print(f"    [{product_counter}] {name[:60]}... ({item.get('price', 0):,.0f}đ)")

        all_products.extend(category_products)
        print(f"  -> {len(category_products)} products for {category_name}")

    # Save to JSON
    output_path = "scripts/tiki_products.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(all_products, f, ensure_ascii=False, indent=2)

    print(f"\n=== Done! {len(all_products)} products saved to {output_path} ===")

    # Print summary
    from collections import Counter
    cat_counts = Counter(p["category_name"] for p in all_products)
    print("\nSummary by category:")
    for cat, count in cat_counts.most_common():
        print(f"  {cat}: {count}")


if __name__ == "__main__":
    main()
