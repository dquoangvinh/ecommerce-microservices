-- =====================================================
-- V5: Cleanup compare_at_price (false-discount audit)
-- =====================================================
--
-- Background: V1 seed inserted ~58% of products (116/198) and many variants
-- with `compare_at_price = price`. The PDP and homepage adapter rendered a
-- strikethrough for any non-NULL compare_at_price, producing a false-discount
-- (dark pattern) — flagged in audit on 2026-05-20.
--
-- This migration:
--   1) Sets compare_at_price = NULL on rows where it is not strictly higher
--      than `price`. NULL is the canonical "no discount" state; downstream
--      code already treats NULL/undefined as "no compare price to show".
--   2) Adds a CHECK constraint so any future write (admin form, service
--      mutation, manual UPDATE) cannot reintroduce the inconsistency.
--
-- Why NULL instead of deleting the column: legitimate discounts exist
-- (82/198 products have compare_at_price > price). The column stays; only
-- meaningless values are removed.
--
-- Legal/UX rationale:
--   - Luật BVQLNTD 2023, Điều 10: cấm cung cấp thông tin sai lệch về nội
--     dung giao dịch (giá là thành phần của giao dịch).
--   - EU Omnibus Directive 2022 & FTC Guides Against Deceptive Pricing:
--     "fictitious former price" / lack of 30-day low.

-- 1. Cleanup existing rows
UPDATE products
   SET compare_at_price = NULL
 WHERE compare_at_price IS NOT NULL
   AND compare_at_price <= price;

UPDATE product_variants
   SET compare_at_price = NULL
 WHERE compare_at_price IS NOT NULL
   AND compare_at_price <= price;

-- 2. Enforce at the DB layer so the bug cannot reappear via any code path.
ALTER TABLE products
  ADD CONSTRAINT chk_products_compare_price_above_price
  CHECK (compare_at_price IS NULL OR compare_at_price > price);

ALTER TABLE product_variants
  ADD CONSTRAINT chk_variants_compare_price_above_price
  CHECK (compare_at_price IS NULL OR compare_at_price > price);
