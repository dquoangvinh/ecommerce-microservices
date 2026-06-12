"""Crawl extra products for thin categories and merge with existing data."""

import json
import re
import time

import requests

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}
BASE = "https://tiki.vn/api/v2/products"

# Load existing
with open("scripts/tiki_products_cleaned.json", "r", encoding="utf-8") as f:
    existing = json.load(f)

existing_tiki_ids = {p["tiki_id"] for p in existing}
print(f"Existing: {len(existing)} products")

VN_MAP = {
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

BAD_PATTERNS = [
    r"sách", r"truyện", r"cáp sạc thay thế", r"dây cao su", r"dock sạc",
    r"chuột", r"tai nghe", r"bàn phím", r"đế nâng", r"giá đỡ",
    r"sạc ắc quy", r"máy đo huyết", r"bóng đèn led eco", r"máy hút bụi",
    r"đồng hồ.*trẻ em", r"trẻ em.*đồng hồ", r"máy làm sạch",
    r"phụ kiện", r"miếng dán", r"kính cường lực",
    r"găng tay", r"quần", r"áo", r"cáp sạc nhanh.*baseus",
    r"đồng hồ treo tường", r"bách khoa", r"toàn thư", r"combo.*cuốn",
    r"hộp sấy giày", r"ổ cắm điện mẫu",
]

EXTRA_QUERIES = [
    ("apple watch series 10", "Smartwatch", "20000000-0000-0000-0000-000000000012", 3),
    ("samsung galaxy watch 7", "Smartwatch", "20000000-0000-0000-0000-000000000012", 3),
    ("amazfit gts bip", "Smartwatch", "20000000-0000-0000-0000-000000000012", 4),
    ("xiaomi mi band 9", "Smartwatch", "20000000-0000-0000-0000-000000000012", 3),
    ("garmin venu sq", "Smartwatch", "20000000-0000-0000-0000-000000000012", 2),
    ("camera ip trong nha", "Camera", "20000000-0000-0000-0000-000000000017", 5),
    ("camera ngoai troi ip67", "Camera", "20000000-0000-0000-0000-000000000017", 5),
    ("o cam wifi thong minh tapo", "Smarthome", "20000000-0000-0000-0000-000000000019", 3),
    ("khoa cua thong minh van tay", "Smarthome", "20000000-0000-0000-0000-000000000019", 3),
    ("robot hut bui lau nha", "Smarthome", "20000000-0000-0000-0000-000000000019", 3),
    ("may loc khong khi", "Smarthome", "20000000-0000-0000-0000-000000000019", 3),
    ("cong tac cam ung thong minh", "Smarthome", "20000000-0000-0000-0000-000000000019", 2),
    ("laptop acer aspire", "Laptop", "20000000-0000-0000-0000-000000000005", 4),
    ("laptop lenovo ideapad", "Laptop", "20000000-0000-0000-0000-000000000005", 4),
    ("laptop dell inspiron", "Laptop", "20000000-0000-0000-0000-000000000005", 4),
    ("macbook air m4", "Laptop", "20000000-0000-0000-0000-000000000005", 3),
    ("laptop gaming asus tuf", "Laptop", "20000000-0000-0000-0000-000000000005", 3),
]


def slugify(text):
    text = text.lower()
    for vc, ac in VN_MAP.items():
        text = text.replace(vc, ac)
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    text = re.sub(r"[\s-]+", "-", text).strip("-")
    return text[:120]


def clean_name(name):
    name = re.sub(r"\s*-\s*[Hh]àng [Cc]hính [Hh]ãng\s*$", "", name)
    name = re.sub(r"\s*\([Hh]àng [Cc]hính [Hh]ãng\)\s*$", "", name)
    return name.strip()


def strip_html(html):
    if not html:
        return ""
    text = re.sub(r"<[^>]+>", " ", html)
    return re.sub(r"\s+", " ", text).strip()[:2000]


def is_relevant(name):
    name_lower = name.lower()
    for pat in BAD_PATTERNS:
        if re.search(pat, name_lower, re.IGNORECASE):
            return False
    return True


new_products = []
for query, cat_name, cat_id, limit in EXTRA_QUERIES:
    try:
        r = requests.get(
            f"{BASE}?limit=10&page=1&q={query}&sort=top_seller",
            headers=HEADERS,
            timeout=30,
        )
        items = r.json().get("data", [])
    except Exception as e:
        print(f"  SKIP query '{query}': {e}")
        time.sleep(2)
        continue
    count = 0
    for item in items:
        if count >= limit:
            break
        tiki_id = item["id"]
        if tiki_id in existing_tiki_ids:
            continue
        if item.get("price", 0) < 50000:
            continue
        if not is_relevant(item["name"]):
            continue

        existing_tiki_ids.add(tiki_id)

        # Fetch detail
        try:
            detail_r = requests.get(f"{BASE}/{tiki_id}", headers=HEADERS, timeout=15)
            detail = detail_r.json() if detail_r.status_code == 200 else {}
        except Exception:
            detail = {}
        time.sleep(0.5)

        images = []
        for img in detail.get("images", [])[:5]:
            url = img.get("base_url") or img.get("large_url", "")
            if url:
                images.append(url)

        short_desc = detail.get("short_description", "")[:500]
        desc = strip_html(detail.get("description", ""))

        name = clean_name(item["name"])
        new_products.append(
            {
                "tiki_id": tiki_id,
                "name": name,
                "slug": slugify(name),
                "description": desc,
                "short_description": short_desc if short_desc else desc[:200],
                "sku": f"TIKI-{tiki_id}",
                "price": item.get("price", 0),
                "compare_at_price": item.get("original_price", item.get("price", 0)),
                "cost_price": int(item.get("price", 0) * 0.7),
                "brand": item.get("brand_name", ""),
                "rating": item.get("rating_average", 0),
                "review_count": item.get("review_count", 0),
                "thumbnail_url": item.get("thumbnail_url", ""),
                "quantity_sold": item.get("quantity_sold", {}).get("value", 0),
                "category_name": cat_name,
                "db_category_id": cat_id,
                "images": images,
                "featured": item.get("quantity_sold", {}).get("value", 0) > 100,
            }
        )
        count += 1
        print(f"  [{cat_name}] {name[:55]}... ({item['price']:,.0f}d)")
    time.sleep(0.5)

print(f"\nNew extra products: {len(new_products)}")

# Merge
merged = existing + new_products
for i, p in enumerate(merged, 1):
    p["db_id"] = f"30000000-0000-0000-0000-{i:012d}"

with open("scripts/tiki_products_cleaned.json", "w", encoding="utf-8") as f:
    json.dump(merged, f, ensure_ascii=False, indent=2)

from collections import Counter

cats = Counter(p["category_name"] for p in merged)
print(f"\nFinal total: {len(merged)}")
for cat, count in sorted(cats.items(), key=lambda x: -x[1]):
    print(f"  {cat}: {count}")
