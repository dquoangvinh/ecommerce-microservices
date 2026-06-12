-- CQRS denormalization: cache product name + category name from product-service
-- so admin search can filter inventory by product name without cross-service join.
-- Source of truth stays in product-service; inventory-service subscribes to
-- product.created / product.updated Kafka events to keep these columns fresh.
-- Pattern: Magento MSI InventoryIndexer, Medusa v2 @medusajs/index, Alibaba 宽表.

ALTER TABLE inventory_items
    ADD COLUMN product_name  VARCHAR(500),
    ADD COLUMN category_name VARCHAR(255);

-- No index on product_name at this scale. LIKE '%term%' with a leading wildcard
-- can't use a B-tree index, and a pg_trgm GIN index is overkill below ~50k rows
-- (the planner will pick sequential scan anyway, which completes in < 50ms on
-- thesis-scale data). If search becomes hot-path later, add:
--   CREATE EXTENSION IF NOT EXISTS pg_trgm;
--   CREATE INDEX idx_inventory_product_name_trgm
--       ON inventory_items USING gin (lower(product_name) gin_trgm_ops);

-- Backfill existing rows at startup via ProductCacheBackfillRunner — a SQL-only
-- migration can't call product-service across the microservice boundary.
