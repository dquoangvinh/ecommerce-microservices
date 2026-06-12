"""
Generate synthetic user interactions for the recommendation system.
Creates realistic browsing/purchase patterns for 100 users across 198 products.

Usage: python scripts/generate_interactions.py
Output: Inserts directly into recommendation_db.user_interactions
"""

import json
import random
import uuid
from datetime import datetime, timedelta, timezone

import psycopg2

# --- Configuration ---
NUM_USERS = 100
MIN_INTERACTIONS_PER_USER = 20
MAX_INTERACTIONS_PER_USER = 120
DAYS_BACK = 90  # Interactions span last 90 days

# Interaction type distribution (probability, weight)
INTERACTION_TYPES = {
    "VIEW": (0.50, 1.0),
    "SEARCH_CLICK": (0.15, 1.5),
    "ADD_TO_CART": (0.15, 3.0),
    "PURCHASE": (0.10, 5.0),
    "WISHLIST": (0.05, 2.0),
    "REVIEW": (0.05, 4.0),
}

# User personas define browsing patterns
# Each persona has category preferences (category_name -> probability weight)
PERSONAS = [
    {
        "name": "mobile_enthusiast",
        "weight": 0.20,
        "categories": {
            "Smartphone": 5, "Ốp lưng & Bao da": 4, "Sạc & Cáp": 3,
            "Tai nghe": 2, "Smartwatch": 2,
        },
    },
    {
        "name": "gamer",
        "weight": 0.15,
        "categories": {
            "Laptop": 4, "Phụ kiện Gaming": 5, "Màn hình": 4,
            "Tai nghe": 3, "Smartphone": 1,
        },
    },
    {
        "name": "smart_home_lover",
        "weight": 0.10,
        "categories": {
            "Smarthome": 5, "Camera": 4, "Smartwatch": 3,
            "Loa": 3, "Tai nghe": 2,
        },
    },
    {
        "name": "budget_shopper",
        "weight": 0.15,
        "categories": {
            "Ốp lưng & Bao da": 4, "Sạc & Cáp": 4, "Tai nghe": 3,
            "Loa": 2, "Smartphone": 2,
        },
    },
    {
        "name": "professional",
        "weight": 0.15,
        "categories": {
            "Laptop": 5, "Màn hình": 4, "Tai nghe": 3,
            "Smartphone": 2, "Smartwatch": 2,
        },
    },
    {
        "name": "apple_fan",
        "weight": 0.10,
        "categories": {
            "Smartphone": 5, "Máy tính bảng": 5, "Smartwatch": 4,
            "Tai nghe": 3, "Laptop": 3,
        },
    },
    {
        "name": "general_browser",
        "weight": 0.15,
        "categories": {
            "Smartphone": 2, "Laptop": 2, "Tai nghe": 2,
            "Loa": 2, "Camera": 2, "Sạc & Cáp": 2,
            "Máy tính bảng": 1, "Màn hình": 1, "Smartwatch": 1,
            "Phụ kiện Gaming": 1, "Smarthome": 1, "Ốp lưng & Bao da": 1,
        },
    },
]


def load_products():
    """Load products from cleaned JSON."""
    with open("scripts/tiki_products_cleaned.json", "r", encoding="utf-8") as f:
        products = json.load(f)

    # Group by category
    by_category = {}
    for p in products:
        cat = p["category_name"]
        if cat not in by_category:
            by_category[cat] = []
        by_category[cat].append(p)

    return products, by_category


def choose_persona():
    """Randomly choose a persona based on weights."""
    personas = PERSONAS
    weights = [p["weight"] for p in personas]
    return random.choices(personas, weights=weights, k=1)[0]


def choose_products_for_user(persona, products_by_cat, num_products):
    """Choose products a user would interact with based on persona."""
    cat_prefs = persona["categories"]
    available_cats = [c for c in cat_prefs if c in products_by_cat]

    if not available_cats:
        available_cats = list(products_by_cat.keys())

    selected = []
    attempts = 0
    selected_ids = set()

    while len(selected) < num_products and attempts < num_products * 5:
        attempts += 1
        # Choose category based on preference weights
        cats = available_cats
        weights = [cat_prefs.get(c, 1) for c in cats]
        cat = random.choices(cats, weights=weights, k=1)[0]

        # Choose a product from that category
        cat_products = products_by_cat[cat]
        product = random.choice(cat_products)

        if product["db_id"] not in selected_ids:
            selected_ids.add(product["db_id"])
            selected.append(product)

    return selected


def generate_interaction_sequence(user_id, product, base_time):
    """Generate a realistic sequence of interactions for a user-product pair.

    Realistic funnel: VIEW -> possibly SEARCH_CLICK -> possibly ADD_TO_CART -> possibly PURCHASE -> possibly REVIEW
    """
    interactions = []
    current_time = base_time

    # Always start with VIEW
    interactions.append({
        "user_id": user_id,
        "product_id": product["db_id"],
        "interaction_type": "VIEW",
        "interaction_weight": 1.0,
        "created_at": current_time,
    })

    # Random chance of deeper engagement
    r = random.random()

    if r < 0.05:
        # Just a view (5%)
        return interactions

    if r < 0.20:
        # View + another view later (15%)
        interactions.append({
            "user_id": user_id,
            "product_id": product["db_id"],
            "interaction_type": "VIEW",
            "interaction_weight": 1.0,
            "created_at": current_time + timedelta(hours=random.randint(1, 48)),
        })
        return interactions

    # Engaged user path
    current_time += timedelta(minutes=random.randint(1, 30))

    if random.random() < 0.4:
        interactions.append({
            "user_id": user_id,
            "product_id": product["db_id"],
            "interaction_type": "SEARCH_CLICK",
            "interaction_weight": 1.5,
            "created_at": current_time,
        })
        current_time += timedelta(minutes=random.randint(1, 10))

    if random.random() < 0.3:
        interactions.append({
            "user_id": user_id,
            "product_id": product["db_id"],
            "interaction_type": "WISHLIST",
            "interaction_weight": 2.0,
            "created_at": current_time,
        })
        current_time += timedelta(hours=random.randint(1, 72))

    if r < 0.55:
        # View + search_click/wishlist only (35%)
        return interactions

    # Add to cart
    interactions.append({
        "user_id": user_id,
        "product_id": product["db_id"],
        "interaction_type": "ADD_TO_CART",
        "interaction_weight": 3.0,
        "created_at": current_time,
    })
    current_time += timedelta(hours=random.randint(0, 24))

    if r < 0.75:
        # Cart abandonment (20%)
        return interactions

    # Purchase
    interactions.append({
        "user_id": user_id,
        "product_id": product["db_id"],
        "interaction_type": "PURCHASE",
        "interaction_weight": 5.0,
        "created_at": current_time,
    })
    current_time += timedelta(days=random.randint(1, 14))

    # Maybe review
    if random.random() < 0.3:
        interactions.append({
            "user_id": user_id,
            "product_id": product["db_id"],
            "interaction_type": "REVIEW",
            "interaction_weight": 4.0,
            "created_at": current_time,
        })

    return interactions


def main():
    random.seed(42)  # Reproducible

    products, products_by_cat = load_products()
    print(f"Loaded {len(products)} products across {len(products_by_cat)} categories")

    # Generate user IDs
    user_ids = [str(uuid.uuid4()) for _ in range(NUM_USERS)]

    # Include the 2 real users
    real_users = [
        "d042680e-547c-4168-a0d0-411c54a04d0c",
        "7c9d1062-88fc-4b6d-a5c5-3afd0159866a",
    ]
    user_ids[:2] = real_users

    all_interactions = []
    now = datetime.now(timezone.utc)
    start_time = now - timedelta(days=DAYS_BACK)

    for i, user_id in enumerate(user_ids):
        persona = choose_persona()
        num_products = random.randint(
            MIN_INTERACTIONS_PER_USER // 3,
            MAX_INTERACTIONS_PER_USER // 3,
        )
        user_products = choose_products_for_user(persona, products_by_cat, num_products)

        for product in user_products:
            base_time = start_time + timedelta(
                seconds=random.randint(0, DAYS_BACK * 86400)
            )
            interactions = generate_interaction_sequence(user_id, product, base_time)
            all_interactions.extend(interactions)

        if (i + 1) % 20 == 0:
            print(f"  Generated interactions for {i+1}/{NUM_USERS} users...")

    print(f"\nTotal interactions: {len(all_interactions)}")

    # Stats
    from collections import Counter
    type_counts = Counter(ix["interaction_type"] for ix in all_interactions)
    print("\nBy type:")
    for t, c in type_counts.most_common():
        print(f"  {t}: {c}")

    unique_users = len(set(ix["user_id"] for ix in all_interactions))
    unique_products = len(set(ix["product_id"] for ix in all_interactions))
    print(f"\nUnique users: {unique_users}")
    print(f"Unique products: {unique_products}")
    sparsity = 1 - len(all_interactions) / (unique_users * unique_products)
    print(f"Matrix sparsity: {sparsity:.2%}")

    # Insert into recommendation_db
    print("\nInserting into recommendation_db...")
    conn = psycopg2.connect(
        host="localhost", port=5432,
        dbname="recommendation_db", user="postgres", password="postgres",
    )
    conn.autocommit = True
    cur = conn.cursor()

    # Clear existing synthetic data
    cur.execute("DELETE FROM user_interactions")
    print("Cleared existing interactions")

    # Batch insert
    batch_size = 500
    inserted = 0
    for i in range(0, len(all_interactions), batch_size):
        batch = all_interactions[i:i + batch_size]
        values = []
        for ix in batch:
            values.append(cur.mogrify(
                "(%s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    str(uuid.uuid4()),
                    ix["user_id"],
                    ix["product_id"],
                    ix["interaction_type"],
                    ix["interaction_weight"],
                    None,  # session_id
                    None,  # metadata
                    ix["created_at"],
                ),
            ).decode())
        sql = (
            "INSERT INTO user_interactions "
            "(id, user_id, product_id, interaction_type, interaction_weight, "
            "session_id, metadata, created_at) VALUES " + ",".join(values)
        )
        cur.execute(sql)
        inserted += len(batch)

    print(f"Inserted {inserted} interactions")

    # Verify
    cur.execute("SELECT COUNT(*) FROM user_interactions")
    total = cur.fetchone()[0]
    cur.execute("SELECT COUNT(DISTINCT user_id) FROM user_interactions")
    users = cur.fetchone()[0]
    cur.execute("SELECT COUNT(DISTINCT product_id) FROM user_interactions")
    prods = cur.fetchone()[0]
    print(f"\nVerification: {total} interactions, {users} users, {prods} products")

    cur.close()
    conn.close()
    print("Done!")


if __name__ == "__main__":
    main()
