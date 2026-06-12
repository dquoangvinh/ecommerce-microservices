import logging
from contextlib import contextmanager

import psycopg2
import psycopg2.extras
import psycopg2.pool
from pgvector.psycopg2 import register_vector

from app.config import settings

logger = logging.getLogger(__name__)

_pool: psycopg2.pool.ThreadedConnectionPool | None = None


def init_pool(min_conn: int = 2, max_conn: int = 10):
    """Initialize the connection pool."""
    global _pool
    if _pool is not None:
        return
    try:
        _pool = psycopg2.pool.ThreadedConnectionPool(
            min_conn,
            max_conn,
            host=settings.db_host,
            port=settings.db_port,
            dbname=settings.db_name,
            user=settings.db_username,
            password=settings.db_password,
        )
        logger.info("Database connection pool initialized (min=%d, max=%d)", min_conn, max_conn)
    except psycopg2.Error as e:
        logger.error("Failed to initialize connection pool: %s", e)
        _pool = None
        raise


def create_tables():
    """Create required tables if they don't exist."""
    global _pool
    if _pool is None:
        logger.warning("Cannot create tables: no database connection pool")
        return

    conn = _pool.getconn()
    try:
        with conn.cursor() as cur:
            # Enable pgvector extension
            cur.execute("CREATE EXTENSION IF NOT EXISTS vector")

            cur.execute("""
                CREATE TABLE IF NOT EXISTS product_embeddings (
                    id VARCHAR(36) PRIMARY KEY,
                    product_id VARCHAR(36) NOT NULL UNIQUE,
                    product_name VARCHAR(500),
                    category_id VARCHAR(36),
                    category_name VARCHAR(255),
                    content TEXT,
                    metadata JSONB,
                    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
                    error_message TEXT,
                    retry_count INT NOT NULL DEFAULT 0,
                    embedding_model VARCHAR(100),
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    embedded_at TIMESTAMPTZ
                )
            """)

            cur.execute("""
                CREATE TABLE IF NOT EXISTS vector_store (
                    id VARCHAR(36) PRIMARY KEY,
                    content TEXT,
                    metadata JSONB,
                    embedding vector(1024)
                )
            """)

            cur.execute("""
                CREATE TABLE IF NOT EXISTS user_interactions (
                    id VARCHAR(36) PRIMARY KEY,
                    user_id VARCHAR(36) NOT NULL,
                    product_id VARCHAR(36) NOT NULL,
                    interaction_type VARCHAR(50) NOT NULL,
                    interaction_weight FLOAT NOT NULL DEFAULT 1.0,
                    session_id VARCHAR(100),
                    metadata JSONB,
                    created_at TIMESTAMPTZ DEFAULT NOW()
                )
            """)

            cur.execute("""
                CREATE TABLE IF NOT EXISTS product_associations (
                    id VARCHAR(36) DEFAULT gen_random_uuid(),
                    source_product_id VARCHAR(36) NOT NULL,
                    target_product_id VARCHAR(36) NOT NULL,
                    co_purchase_count INT NOT NULL DEFAULT 0,
                    co_view_count INT NOT NULL DEFAULT 0,
                    co_cart_count INT NOT NULL DEFAULT 0,
                    association_score FLOAT NOT NULL DEFAULT 0.0,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(source_product_id, target_product_id)
                )
            """)

            cur.execute("""
                CREATE TABLE IF NOT EXISTS trending_products (
                    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
                    product_id VARCHAR(36) NOT NULL,
                    category_id VARCHAR(36),
                    trend_date DATE NOT NULL DEFAULT CURRENT_DATE,
                    view_count INT NOT NULL DEFAULT 0,
                    purchase_count INT NOT NULL DEFAULT 0,
                    cart_count INT NOT NULL DEFAULT 0,
                    trend_score FLOAT NOT NULL DEFAULT 0.0,
                    created_at TIMESTAMPTZ DEFAULT NOW(),
                    updated_at TIMESTAMPTZ DEFAULT NOW(),
                    UNIQUE(product_id, trend_date)
                )
            """)

            # Indexes
            cur.execute("CREATE INDEX IF NOT EXISTS idx_user_interactions_user ON user_interactions(user_id)")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_user_interactions_product ON user_interactions(product_id)")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_product_associations_source ON product_associations(source_product_id)")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_trending_products_date ON trending_products(trend_date)")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_product_embeddings_status ON product_embeddings(status)")

            conn.commit()
            logger.info("Database tables created/verified successfully")
    except Exception as e:
        conn.rollback()
        logger.error("Failed to create tables: %s", e)
        raise
    finally:
        _pool.putconn(conn)


def close_pool():
    """Close all connections in the pool."""
    global _pool
    if _pool is not None:
        _pool.closeall()
        _pool = None
        logger.info("Database connection pool closed")


@contextmanager
def get_connection():
    """Get a PostgreSQL connection from the pool with pgvector type registered."""
    global _pool
    if _pool is None:
        init_pool()
    conn = None
    try:
        conn = _pool.getconn()
        register_vector(conn)
        yield conn
    except psycopg2.Error as e:
        logger.error("Database connection error: %s", e)
        raise
    finally:
        if conn is not None:
            _pool.putconn(conn)


def execute_query(query: str, params: tuple = None) -> list[dict]:
    """Execute a SELECT query and return results as list of dicts."""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(query, params)
            return [dict(row) for row in cur.fetchall()]


def execute_one(query: str, params: tuple = None) -> dict | None:
    """Execute a SELECT query and return the first result as a dict."""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(query, params)
            row = cur.fetchone()
            return dict(row) if row else None


def execute_scalar(query: str, params: tuple = None):
    """Execute a query and return a single scalar value."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            row = cur.fetchone()
            return row[0] if row else None


def execute_update(query: str, params: tuple = None) -> int:
    """Execute an INSERT/UPDATE/DELETE and return rows affected."""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            conn.commit()
            return cur.rowcount


def seed_associations(force: bool = False) -> int:
    """Seed realistic product associations for demo/development.

    Creates cross-category complementary product pairings based on
    what customers typically buy together with tech products:
    - Smartphone → Cases, Chargers/Cables, Headphones, Power banks
    - Laptop → Mouse, Monitor, Headphones, Laptop stand
    - Tablet → Cases, Chargers, Headphones
    etc.

    Returns the number of associations created (0 if skipped).
    """
    count = execute_scalar("SELECT COUNT(*) FROM product_associations")

    if not force and count and count > 0:
        logger.info("product_associations already has %d rows, skipping (use force=True to re-seed)", count)
        return 0

    # Clear old data before seeding
    if count and count > 0:
        logger.info("Clearing %d old associations before re-seeding", count)
        execute_update("DELETE FROM product_associations")

    logger.info("Seeding realistic product associations...")

    # Product ID helper — all IDs follow pattern 30000000-0000-0000-0000-0000000000XX
    def pid(n: int) -> str:
        return f"30000000-0000-0000-0000-{n:012d}"

    # Category groups (from V7__seed_real_products.sql + V3__update_electronics_categories.sql)
    smartphones = [pid(i) for i in range(1, 38)]          # 001-037
    tablets = [pid(i) for i in range(38, 52)]              # 038-051
    cases = [pid(i) for i in range(52, 67)]                # 052-066
    chargers_cables = [pid(i) for i in range(67, 85)]      # 067-084
    laptops = [pid(i) for i in range(85, 93)] + [pid(i) for i in range(191, 199)]  # 085-092, 191-198
    monitors = [pid(i) for i in range(93, 107)]            # 093-106
    headphones = [pid(i) for i in range(107, 123)]         # 107-122
    speakers = [pid(i) for i in range(123, 136)]           # 123-135
    smartwatches = [pid(i) for i in [136, 137] + list(range(160, 173))]  # 136-137, 160-172
    gaming_accessories = [pid(i) for i in range(138, 153)]  # 138-152
    cameras = [pid(i) for i in range(153, 159)] + [pid(i) for i in range(173, 182)]  # 153-158, 173-181

    import random
    random.seed(42)  # deterministic

    associations = []  # (source, target, co_purchase, co_view, co_cart)

    def add_pair(src: str, tgt: str, purchases: int, views: int, carts: int):
        """Add bidirectional association pair."""
        associations.append((src, tgt, purchases, views, carts))
        associations.append((tgt, src, purchases, views, carts))

    # ── Smartphone → Cases (strong: people always buy a case with a new phone) ──
    iphone_cases = [pid(i) for i in range(52, 59)]     # iPhone cases
    samsung_cases = [pid(i) for i in range(59, 67)]     # Samsung cases
    apple_phones = [pid(i) for i in range(1, 8)]        # iPhones 001-007
    samsung_phones = [pid(i) for i in range(8, 16)]     # Samsung 008-015

    for phone in apple_phones:
        for case in random.sample(iphone_cases, min(4, len(iphone_cases))):
            add_pair(phone, case, random.randint(8, 20), random.randint(30, 80), random.randint(15, 40))

    for phone in samsung_phones:
        for case in random.sample(samsung_cases, min(4, len(samsung_cases))):
            add_pair(phone, case, random.randint(6, 15), random.randint(25, 60), random.randint(10, 30))

    # ── Smartphone → Chargers & Cables (very common combo) ──
    usb_c_chargers = [pid(i) for i in range(67, 81)]   # Chargers + cables
    power_banks = [pid(i) for i in range(81, 85)]       # Power banks

    for phone in smartphones[:20]:  # Top 20 phones
        for charger in random.sample(usb_c_chargers, 3):
            add_pair(phone, charger, random.randint(5, 15), random.randint(20, 50), random.randint(8, 25))
        for pb in random.sample(power_banks, 2):
            add_pair(phone, pb, random.randint(3, 10), random.randint(15, 40), random.randint(5, 15))

    # ── Smartphone → Headphones (common) ──
    for phone in smartphones[:15]:
        for hp in random.sample(headphones, 3):
            add_pair(phone, hp, random.randint(4, 12), random.randint(15, 45), random.randint(6, 20))

    # ── Smartphone → Smartwatch (common combo) ──
    for phone in apple_phones:
        apple_watches = [pid(i) for i in [136, 137, 160, 161, 162]]
        for watch in random.sample(apple_watches, min(2, len(apple_watches))):
            add_pair(phone, watch, random.randint(3, 8), random.randint(10, 30), random.randint(4, 12))

    # ── Laptop → Monitor (very common) ──
    for laptop in laptops:
        for monitor in random.sample(monitors, 3):
            add_pair(laptop, monitor, random.randint(5, 15), random.randint(20, 50), random.randint(8, 20))

    # ── Laptop → Headphones ──
    for laptop in laptops[:8]:
        for hp in random.sample(headphones, 2):
            add_pair(laptop, hp, random.randint(3, 10), random.randint(15, 35), random.randint(5, 15))

    # ── Laptop → Mouse (pid 196, 197) + Laptop stand (pid 198) ──
    mouse_stand = [pid(196), pid(197), pid(198)]
    for laptop in laptops:
        for accessory in mouse_stand:
            add_pair(laptop, accessory, random.randint(8, 20), random.randint(25, 60), random.randint(10, 30))

    # ── Laptop → Chargers ──
    high_watt_chargers = [pid(67), pid(68), pid(69)]  # 45W-70W chargers
    for laptop in laptops[:8]:
        for charger in high_watt_chargers:
            add_pair(laptop, charger, random.randint(3, 8), random.randint(10, 25), random.randint(4, 12))

    # ── Tablet → Cases + Chargers + Headphones ──
    for tablet in tablets[:8]:
        for case in random.sample(cases[:7], 2):  # iPhone cases also fit iPads loosely
            add_pair(tablet, case, random.randint(3, 8), random.randint(10, 30), random.randint(4, 12))
        for charger in random.sample(usb_c_chargers[:6], 2):
            add_pair(tablet, charger, random.randint(3, 8), random.randint(10, 25), random.randint(4, 10))
        for hp in random.sample(headphones, 2):
            add_pair(tablet, hp, random.randint(2, 6), random.randint(8, 20), random.randint(3, 8))

    # ── Monitor → Gaming accessories ──
    for monitor in monitors[:6]:
        for ga in random.sample(gaming_accessories, 3):
            add_pair(monitor, ga, random.randint(3, 10), random.randint(10, 30), random.randint(4, 12))

    # ── Smartwatch → Headphones (fitness combo) ──
    for watch in smartwatches[:6]:
        for hp in random.sample(headphones, 2):
            add_pair(watch, hp, random.randint(3, 8), random.randint(10, 25), random.randint(4, 10))

    # ── Camera → Smart home devices ──
    smart_devices = [pid(i) for i in range(182, 191)]  # Thiết bị điều khiển
    for cam in cameras[:5]:
        for dev in random.sample(smart_devices, 2):
            add_pair(cam, dev, random.randint(2, 6), random.randint(8, 20), random.randint(3, 8))

    # ── Headphones → Speakers (audio enthusiast combo) ──
    for hp in headphones[:6]:
        for spk in random.sample(speakers, 2):
            add_pair(hp, spk, random.randint(2, 5), random.randint(8, 20), random.randint(3, 8))

    # Deduplicate (keep highest scores for same pair)
    merged: dict[tuple[str, str], tuple[int, int, int]] = {}
    for src, tgt, p, v, c in associations:
        key = (src, tgt)
        if key in merged:
            ep, ev, ec = merged[key]
            merged[key] = (max(ep, p), max(ev, v), max(ec, c))
        else:
            merged[key] = (p, v, c)

    # Insert into DB
    with get_connection() as conn:
        with conn.cursor() as cur:
            for (src, tgt), (p, v, c) in merged.items():
                score = p * 5.0 + c * 3.0 + v * 1.0
                cur.execute(
                    """
                    INSERT INTO product_associations
                        (source_product_id, target_product_id, co_purchase_count,
                         co_view_count, co_cart_count, association_score)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    ON CONFLICT (source_product_id, target_product_id) DO NOTHING
                    """,
                    (src, tgt, p, v, c, score),
                )
            conn.commit()

    logger.info("Seeded %d product associations", len(merged))
    return len(merged)


def check_db_connection() -> bool:
    """Check if the database is reachable."""
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                return True
    except Exception:
        return False
