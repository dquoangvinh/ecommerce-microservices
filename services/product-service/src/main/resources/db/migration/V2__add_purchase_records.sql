-- =====================================================
-- PURCHASE_RECORDS TABLE
-- Replicated from order-service via Kafka events.
-- Used to validate "verified purchase" reviews.
-- =====================================================
CREATE TABLE purchase_records (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID        NOT NULL,
    product_id   UUID        NOT NULL,
    order_id     UUID        NOT NULL,
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_user_product_order UNIQUE (user_id, product_id, order_id)
);

CREATE INDEX idx_purchase_records_user_product ON purchase_records (user_id, product_id);
CREATE INDEX idx_purchase_records_order_id ON purchase_records (order_id);
