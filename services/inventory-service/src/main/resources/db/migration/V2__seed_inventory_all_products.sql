-- =====================================================
-- Seed inventory for all products (028-198)
-- Products 001-027 already have inventory from V1.
-- Uses Main Warehouse (aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa).
-- Quantity varies by product range to simulate realistic stock levels.
-- =====================================================

INSERT INTO inventory_items (product_id, sku, warehouse_id, quantity_available, quantity_reserved, quantity_on_hand, reorder_point, reorder_quantity, low_stock_threshold, status)
SELECT
    p.product_id,
    'SKU-' || LPAD(p.num::text, 4, '0'),
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    -- Vary quantity: accessories (28-80) get more stock, electronics (81-198) get less
    CASE
        WHEN p.num <= 80  THEN 100 + (p.num * 3 % 200)  -- 100-300 for accessories
        WHEN p.num <= 150 THEN 50 + (p.num * 7 % 150)   -- 50-200 for mid-range
        ELSE 30 + (p.num * 11 % 100)                     -- 30-130 for others
    END AS quantity_available,
    0 AS quantity_reserved,
    -- on_hand = available (no reservations yet)
    CASE
        WHEN p.num <= 80  THEN 100 + (p.num * 3 % 200)
        WHEN p.num <= 150 THEN 50 + (p.num * 7 % 150)
        ELSE 30 + (p.num * 11 % 100)
    END AS quantity_on_hand,
    10 AS reorder_point,
    50 AS reorder_quantity,
    20 AS low_stock_threshold,
    'IN_STOCK'
FROM (
    SELECT
        ('30000000-0000-0000-0000-' || LPAD(num::text, 12, '0'))::uuid AS product_id,
        num
    FROM generate_series(28, 198) AS num
) p
WHERE NOT EXISTS (
    SELECT 1 FROM inventory_items i WHERE i.product_id = p.product_id
);
