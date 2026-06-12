"""
Seed demo user interactions for recommendation system.

Usage:
    cd services/recommendation-ml
    venv/Scripts/python.exe scripts/seed_interactions.py

Generates realistic browsing/purchase patterns:
- 30 users with category preferences (phone, laptop, mixed)
- 70% interactions in preferred categories, 30% random browsing
- Realistic ratio: VIEW 60%, ADD_TO_CART 25%, PURCHASE 15%
- Populates: user_interactions + trending_products tables
"""

import random
import uuid
import sys
import os
from datetime import datetime, timedelta, timezone

import psycopg2
import requests

# Config
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = os.getenv("DB_NAME", "recommendation_db")
DB_USER = os.getenv("DB_USERNAME", "postgres")
DB_PASS = os.getenv("DB_PASSWORD", "postgres")
PRODUCT_API = os.getenv("PRODUCT_API", "http://localhost:8082/api/v1/products")

NUM_USERS = 500
MIN_INTERACTIONS = 15
MAX_INTERACTIONS = 40

INTERACTION_WEIGHTS = {
    "VIEW": 1.0,
    "ADD_TO_CART": 3.0,
    "PURCHASE": 5.0,
}
# Realistic distribution
INTERACTION_POOL = ["VIEW"] * 6 + ["ADD_TO_CART"] * 3 + ["PURCHASE"] * 1


def fetch_products():
    """Fetch all products grouped by category from product-service."""
    products = []
    page = 0
    while True:
        resp = requests.get(f"{PRODUCT_API}?page={page}&size=50", timeout=10)
        resp.raise_for_status()
        data = resp.json()["data"]
        for p in data["content"]:
            cat = p["categories"][0]["slug"] if p.get("categories") else "other"
            products.append({"id": p["id"], "cat": cat})
        if data["last"]:
            break
        page += 1
    return products


def group_by_category(products):
    """Group product IDs by category slug."""
    groups = {}
    for p in products:
        groups.setdefault(p["cat"], []).append(p["id"])
    return groups


def generate_interactions(products, cat_products):
    """Generate realistic user interaction data."""
    cats = list(cat_products.keys())
    all_ids = [p["id"] for p in products]
    now = datetime.now(timezone.utc)
    interactions = []

    for _ in range(NUM_USERS):
        user_id = str(uuid.uuid4())
        # Each user prefers 1-2 categories
        preferred = random.sample(cats, min(2, len(cats)))
        preferred_ids = []
        for c in preferred:
            preferred_ids.extend(cat_products[c])

        n = random.randint(MIN_INTERACTIONS, MAX_INTERACTIONS)
        for _ in range(n):
            # 70% preferred, 30% random browsing
            if random.random() < 0.7 and preferred_ids:
                pid = random.choice(preferred_ids)
            else:
                pid = random.choice(all_ids)

            itype = random.choice(INTERACTION_POOL)
            weight = INTERACTION_WEIGHTS[itype]
            days_ago = random.randint(0, 30)
            hours_ago = random.randint(0, 23)
            ts = now - timedelta(days=days_ago, hours=hours_ago)

            interactions.append((
                str(uuid.uuid4()),  # id
                user_id,
                pid,
                itype,
                weight,
                ts,
            ))

    return interactions


def generate_trending(interactions, products):
    """Aggregate interactions into trending_products per day."""
    # Count by (product_id, date)
    daily = {}
    for _, _, pid, itype, _, ts in interactions:
        day = ts.date()
        key = (pid, day)
        if key not in daily:
            daily[key] = {"view": 0, "cart": 0, "purchase": 0}
        if itype == "VIEW":
            daily[key]["view"] += 1
        elif itype == "ADD_TO_CART":
            daily[key]["cart"] += 1
        elif itype == "PURCHASE":
            daily[key]["purchase"] += 1

    trending = []
    for (pid, day), counts in daily.items():
        score = counts["view"] * 1.0 + counts["cart"] * 3.0 + counts["purchase"] * 5.0
        trending.append((
            str(uuid.uuid4()),
            pid,
            None,  # category_id
            day,
            counts["view"],
            counts["purchase"],
            counts["cart"],
            score,
        ))
    return trending


def seed(conn, interactions, trending):
    """Batch insert into database."""
    cur = conn.cursor()

    # Clear existing seed data
    cur.execute("DELETE FROM user_interactions")
    cur.execute("DELETE FROM trending_products")

    # Batch insert interactions
    args = ",".join(
        cur.mogrify("(%s,%s,%s,%s,%s,%s)", row).decode()
        for row in interactions
    )
    if args:
        cur.execute(
            f"INSERT INTO user_interactions (id, user_id, product_id, interaction_type, interaction_weight, created_at) VALUES {args}"
        )

    # Batch insert trending
    args = ",".join(
        cur.mogrify("(%s,%s,%s,%s,%s,%s,%s,%s)", row).decode()
        for row in trending
    )
    if args:
        cur.execute(
            f"INSERT INTO trending_products (id, product_id, category_id, trend_date, view_count, purchase_count, cart_count, trend_score) VALUES {args}"
        )

    conn.commit()
    cur.close()


def main():
    print("Fetching products from product-service...")
    products = fetch_products()
    cat_products = group_by_category(products)
    print(f"  {len(products)} products in {len(cat_products)} categories")

    print(f"Generating interactions for {NUM_USERS} users...")
    interactions = generate_interactions(products, cat_products)
    print(f"  {len(interactions)} interactions generated")

    print("Aggregating trending data...")
    trending = generate_trending(interactions, products)
    print(f"  {len(trending)} trending records")

    print("Inserting into database...")
    conn = psycopg2.connect(
        host=DB_HOST, port=DB_PORT, dbname=DB_NAME,
        user=DB_USER, password=DB_PASS,
    )
    try:
        seed(conn, interactions, trending)
        print("Done!")
        print(f"  user_interactions: {len(interactions)} rows")
        print(f"  trending_products: {len(trending)} rows")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
