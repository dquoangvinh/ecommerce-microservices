-- Order Service Database Schema (Consolidated)
-- Generated from V1 through V13 migrations
-- Represents the final end-state schema

-- =====================================================
-- Sequence for order number generation
-- =====================================================
CREATE SEQUENCE IF NOT EXISTS order_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 100;

COMMENT ON SEQUENCE order_number_seq IS 'Sequence for generating unique order numbers';

-- =====================================================
-- Orders table
-- =====================================================
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(20) NOT NULL UNIQUE,
    user_id UUID NOT NULL,
    user_email VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    subtotal DECIMAL(12, 2) NOT NULL,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    shipping_amount DECIMAL(12, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'VND',
    notes VARCHAR(500),

    -- Shipping address
    shipping_full_name VARCHAR(100),
    shipping_phone VARCHAR(20),
    shipping_address_line1 VARCHAR(200),
    shipping_address_line2 VARCHAR(200),
    shipping_city VARCHAR(100),
    shipping_state VARCHAR(100),
    shipping_country VARCHAR(100),
    shipping_postal_code VARCHAR(20),

    -- Billing address
    billing_full_name VARCHAR(100),
    billing_phone VARCHAR(20),
    billing_address_line1 VARCHAR(200),
    billing_address_line2 VARCHAR(200),
    billing_city VARCHAR(100),
    billing_state VARCHAR(100),
    billing_country VARCHAR(100),
    billing_postal_code VARCHAR(20),

    payment_method VARCHAR(50),
    payment_id UUID,
    paid_at TIMESTAMP WITH TIME ZONE,
    shipped_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    cancellation_reason VARCHAR(500),

    -- Audit columns
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_order_number ON orders(order_number);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_orders_user_email ON orders(user_email);
CREATE INDEX idx_orders_is_deleted ON orders(is_deleted);

COMMENT ON COLUMN orders.user_email IS 'User email for sending order notifications';

-- =====================================================
-- Order items table
-- =====================================================
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    product_sku VARCHAR(50),
    product_image_url VARCHAR(500),
    category_name VARCHAR(100),
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(12, 2) NOT NULL,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    subtotal DECIMAL(12, 2) NOT NULL,
    reservation_id UUID,

    -- Audit columns
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);
CREATE INDEX idx_order_items_is_deleted ON order_items(is_deleted);

-- =====================================================
-- Order status history table
-- =====================================================
CREATE TABLE order_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    previous_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    comment VARCHAR(500),

    -- Audit columns
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_order_status_history_order_id ON order_status_history(order_id);
CREATE INDEX idx_order_status_history_created_at ON order_status_history(created_at DESC);
CREATE INDEX idx_order_status_history_is_deleted ON order_status_history(is_deleted);

-- =====================================================
-- Order notes table
-- =====================================================
CREATE TABLE order_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    author_id UUID NOT NULL,
    author_name VARCHAR(100),
    content VARCHAR(2000) NOT NULL,
    note_type VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    is_internal BOOLEAN DEFAULT true,

    -- Audit columns
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_order_notes_order_id ON order_notes(order_id);
CREATE INDEX idx_order_notes_author_id ON order_notes(author_id);

-- =====================================================
-- Outbox events table (Transactional Outbox pattern)
-- =====================================================
CREATE TABLE outbox_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    topic           VARCHAR(255)    NOT NULL,
    event_key       VARCHAR(255)    NOT NULL,
    payload         TEXT            NOT NULL,
    event_type      VARCHAR(255)    NOT NULL,
    status          VARCHAR(20)     NOT NULL DEFAULT 'PENDING',
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ,
    retry_count     INT             NOT NULL DEFAULT 0,
    failure_reason  VARCHAR(500)
);

CREATE INDEX idx_outbox_events_status ON outbox_events (status, created_at) WHERE status = 'PENDING';

-- =====================================================
-- Saga instances table (Order creation saga)
-- =====================================================
CREATE TABLE saga_instances (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                    UUID            NOT NULL UNIQUE,
    order_number                VARCHAR(50)     NOT NULL,
    user_id                     UUID            NOT NULL,
    current_step                VARCHAR(30)     NOT NULL,
    status                      VARCHAR(20)     NOT NULL,
    failure_reason              TEXT,
    inventory_reserved          BOOLEAN         NOT NULL DEFAULT FALSE,
    payment_processed           BOOLEAN         NOT NULL DEFAULT FALSE,
    expected_item_count         INT             NOT NULL DEFAULT 0,
    reserved_product_ids        JSONB           DEFAULT '[]'::jsonb,
    refund_confirmed            BOOLEAN         NOT NULL DEFAULT FALSE,
    inventory_release_confirmed BOOLEAN         NOT NULL DEFAULT FALSE,
    retry_count                 INT             NOT NULL DEFAULT 0,
    created_at                  TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ,
    created_by                  VARCHAR(255),
    updated_by                  VARCHAR(255),
    version                     BIGINT          NOT NULL DEFAULT 0,
    is_deleted                  BOOLEAN         NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_saga_instances_timeout
    ON saga_instances (status, updated_at)
    WHERE status IN ('IN_PROGRESS', 'COMPENSATING');

-- =====================================================
-- Function to update updated_at timestamp
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Triggers for auto-updating updated_at
-- =====================================================
CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_order_items_updated_at
    BEFORE UPDATE ON order_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_order_status_history_updated_at
    BEFORE UPDATE ON order_status_history
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Seed 30 demo orders
-- =====================================================
-- User UUIDs (from user-service V15):
--   u1 = 10000000-0000-0000-0000-000000000001 (Nguyễn Văn An)
--   u2 = 10000000-0000-0000-0000-000000000002 (Trần Thị Bình)
--   u3 = 10000000-0000-0000-0000-000000000003 (Lê Hoàng Cường)
--   u4 = 10000000-0000-0000-0000-000000000004 (Phạm Thị Dung)
--   u5 = 10000000-0000-0000-0000-000000000005 (Hoàng Minh Đức)
--   u6 = 10000000-0000-0000-0000-000000000006 (Vũ Thị Hoa)
--   u7 = 10000000-0000-0000-0000-000000000007 (Đặng Quốc Hùng)
--   u8 = 10000000-0000-0000-0000-000000000008 (Bùi Thị Mai)
--
-- Product UUIDs: 30000000-0000-0000-0000-0000000000XX (from product-service V4/V7)
-- NOTE: V9 normalized CONFIRMED -> PAID. Seed data below reflects the final state.

-- ============ DELIVERED orders (7) — Jan 5-20, delivered Jan 15-30 ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method, paid_at, shipped_at, delivered_at,
    created_at, updated_at, version, is_deleted) VALUES
-- #1: iPhone 17 + Ốp lưng
('20000000-0000-0000-0000-000000000001', 'ORD-000001', '10000000-0000-0000-0000-000000000001', 'an.nguyen@email.com', 'DELIVERED',
 24289000, 0, 0, 0, 24289000, 'VND',
 'Nguyễn Văn An', '0901000001', '45 Nguyễn Chí Thanh', 'Phường Láng Hạ', 'Hà Nội', 'Hà Nội', 'Việt Nam', '100000',
 'VNPAY', '2026-01-05 10:30:00+07', '2026-01-07 08:00:00+07', '2026-01-10 14:20:00+07',
 '2026-01-05 10:15:00+07', '2026-01-10 14:20:00+07', 0, false),

-- #2: iPhone 17 Pro
('20000000-0000-0000-0000-000000000002', 'ORD-000002', '10000000-0000-0000-0000-000000000002', 'binh.tran@email.com', 'DELIVERED',
 34990000, 500000, 0, 0, 34490000, 'VND',
 'Trần Thị Bình', '0901000002', '120 Lê Lợi', 'Phường Bến Thành, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-01-06 14:00:00+07', '2026-01-08 09:30:00+07', '2026-01-12 16:45:00+07',
 '2026-01-06 13:45:00+07', '2026-01-12 16:45:00+07', 0, false),

-- #3: TechHub Book Air 14
('20000000-0000-0000-0000-000000000003', 'ORD-000003', '10000000-0000-0000-0000-000000000003', 'cuong.le@email.com', 'DELIVERED',
 18990000, 0, 0, 0, 18990000, 'VND',
 'Lê Hoàng Cường', '0901000003', '78 Trần Phú', 'Phường Hải Châu 1', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', '550000',
 'BANK_TRANSFER', '2026-01-08 09:20:00+07', '2026-01-10 07:00:00+07', '2026-01-15 11:30:00+07', 'GHTK260108003', 'GHTK', '2026-01-16 00:00:00+07',
 '2026-01-08 09:00:00+07', '2026-01-15 11:30:00+07', 0, false),

-- #4: Buds Pro + Cable USB-C
('20000000-0000-0000-0000-000000000004', 'ORD-000004', '10000000-0000-0000-0000-000000000004', 'dung.pham@email.com', 'DELIVERED',
 3689000, 0, 30000, 0, 3719000, 'VND',
 'Phạm Thị Dung', '0901000004', '25 Nguyễn Trãi', 'Phường 2, Quận 5', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'COD', NULL, '2026-01-11 08:00:00+07', '2026-01-16 09:15:00+07',
 '2026-01-10 20:30:00+07', '2026-01-16 09:15:00+07', 0, false),

-- #5: TechHub Book Pro 15
('20000000-0000-0000-0000-000000000005', 'ORD-000005', '10000000-0000-0000-0000-000000000005', 'duc.hoang@email.com', 'DELIVERED',
 32990000, 1000000, 0, 0, 31990000, 'VND',
 'Hoàng Minh Đức', '0901000005', '168 Hai Bà Trưng', 'Phường Đa Kao, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-01-12 16:00:00+07', '2026-01-14 10:00:00+07', '2026-01-18 13:00:00+07',
 '2026-01-12 15:45:00+07', '2026-01-18 13:00:00+07', 0, false),

-- #6: Watch Pro + Band Fitness
('20000000-0000-0000-0000-000000000006', 'ORD-000006', '10000000-0000-0000-0000-000000000006', 'hoa.vu@email.com', 'DELIVERED',
 5980000, 200000, 0, 0, 5780000, 'VND',
 'Vũ Thị Hoa', '0901000006', '55 Phan Đình Phùng', 'Phường 15, Quận Phú Nhuận', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-01-14 11:00:00+07', '2026-01-16 08:30:00+07', '2026-01-20 10:00:00+07', 'GHTK260114006', 'GHTK', '2026-01-21 00:00:00+07',
 '2026-01-14 10:50:00+07', '2026-01-20 10:00:00+07', 0, false),

-- #7: Monitor 27" 4K + Keyboard Mechanical
('20000000-0000-0000-0000-000000000007', 'ORD-000007', '10000000-0000-0000-0000-000000000007', 'hung.dang@email.com', 'DELIVERED',
 10880000, 0, 0, 0, 10880000, 'VND',
 'Đặng Quốc Hùng', '0901000007', '90 Lê Duẩn', 'Phường Bến Nghé, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'BANK_TRANSFER', '2026-01-16 08:00:00+07', '2026-01-18 07:45:00+07', '2026-01-22 15:30:00+07',
 '2026-01-16 07:50:00+07', '2026-01-22 15:30:00+07', 0, false);

-- ============ SHIPPED orders (4) — Jan 28 - Feb 5, shipped Feb 3-10 ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method, paid_at, shipped_at,
    created_at, updated_at, version, is_deleted) VALUES
-- #8: Gaming X16 RTX4060
('20000000-0000-0000-0000-000000000008', 'ORD-000008', '10000000-0000-0000-0000-000000000001', 'an.nguyen@email.com', 'SHIPPED',
 35990000, 0, 0, 0, 35990000, 'VND',
 'Nguyễn Văn An', '0901000001', '45 Nguyễn Chí Thanh', 'Phường Láng Hạ', 'Hà Nội', 'Hà Nội', 'Việt Nam', '100000',
 'VNPAY', '2026-01-28 15:00:00+07', '2026-02-03 09:00:00+07',
 '2026-01-28 14:50:00+07', '2026-02-03 09:00:00+07', 0, false),

-- #9: Tab Pro 11 256GB
('20000000-0000-0000-0000-000000000009', 'ORD-000009', '10000000-0000-0000-0000-000000000003', 'cuong.le@email.com', 'SHIPPED',
 16990000, 0, 0, 0, 16990000, 'VND',
 'Lê Hoàng Cường', '0901000003', '78 Trần Phú', 'Phường Hải Châu 1', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', '550000',
 'BANK_TRANSFER', '2026-01-30 09:30:00+07', '2026-02-05 08:00:00+07',
 '2026-01-30 09:20:00+07', '2026-02-05 08:00:00+07', 0, false),

-- #10: Headphone Over-ear ANC + Speaker 20W
('20000000-0000-0000-0000-000000000010', 'ORD-000010', '10000000-0000-0000-0000-000000000005', 'duc.hoang@email.com', 'SHIPPED',
 6480000, 0, 30000, 0, 6510000, 'VND',
 'Hoàng Minh Đức', '0901000005', '168 Hai Bà Trưng', 'Phường Đa Kao, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-02-01 12:00:00+07', '2026-02-07 10:30:00+07', 'GHTK260201010', 'GHTK', '2026-02-16 00:00:00+07',
 '2026-02-01 11:50:00+07', '2026-02-07 10:30:00+07', 0, false),

-- #11: TechHub Note 128GB
('20000000-0000-0000-0000-000000000011', 'ORD-000011', '10000000-0000-0000-0000-000000000008', 'mai.bui@email.com', 'SHIPPED',
 14990000, 0, 0, 0, 14990000, 'VND',
 'Bùi Thị Mai', '0901000008', '33 Quang Trung', 'Phường Ngô Quyền', 'Hải Phòng', 'Hải Phòng', 'Việt Nam', '180000',
 'VNPAY', '2026-02-03 16:20:00+07', '2026-02-09 07:30:00+07',
 '2026-02-03 16:10:00+07', '2026-02-09 07:30:00+07', 0, false);

-- ============ PROCESSING orders (4) — Feb 1-8 ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method, paid_at,
    created_at, updated_at, version, is_deleted) VALUES
-- #12: TechHub Pro Max 256GB
('20000000-0000-0000-0000-000000000012', 'ORD-000012', '10000000-0000-0000-0000-000000000002', 'binh.tran@email.com', 'PROCESSING',
 24990000, 0, 0, 0, 24990000, 'VND',
 'Trần Thị Bình', '0901000002', '120 Lê Lợi', 'Phường Bến Thành, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-02-01 09:00:00+07',
 '2026-02-01 08:45:00+07', '2026-02-06 14:00:00+07', 0, false),

-- #13: Soundbar 2.1 + Earbuds Lite
('20000000-0000-0000-0000-000000000013', 'ORD-000013', '10000000-0000-0000-0000-000000000004', 'dung.pham@email.com', 'PROCESSING',
 4780000, 0, 30000, 0, 4810000, 'VND',
 'Phạm Thị Dung', '0901000004', '25 Nguyễn Trãi', 'Phường 2, Quận 5', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'COD', NULL,
 '2026-02-03 15:30:00+07', '2026-02-07 10:00:00+07', 0, false),

-- #14: Gaming Chair Ergonomic
('20000000-0000-0000-0000-000000000014', 'ORD-000014', '10000000-0000-0000-0000-000000000008', 'mai.bui@email.com', 'PROCESSING',
 4990000, 0, 0, 0, 4990000, 'VND',
 'Bùi Thị Mai', '0901000008', '33 Quang Trung', 'Phường Ngô Quyền', 'Hải Phòng', 'Hải Phòng', 'Việt Nam', '180000',
 'BANK_TRANSFER', '2026-02-05 11:00:00+07',
 '2026-02-05 10:50:00+07', '2026-02-08 09:00:00+07', 0, false),

-- #15: Monitor Gaming 24" 165Hz
('20000000-0000-0000-0000-000000000015', 'ORD-000015', '10000000-0000-0000-0000-000000000006', 'hoa.vu@email.com', 'PROCESSING',
 4990000, 0, 0, 0, 4990000, 'VND',
 'Vũ Thị Hoa', '0901000006', '55 Phan Đình Phùng', 'Phường 15, Quận Phú Nhuận', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-02-06 17:00:00+07',
 '2026-02-06 16:50:00+07', '2026-02-09 08:30:00+07', 0, false);

-- ============ PAID orders (4) — Feb 5-10 (originally CONFIRMED, normalized by V9) ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method, paid_at,
    created_at, updated_at, version, is_deleted) VALUES
-- #16: Tab Mini 8 + Ốp lưng
('20000000-0000-0000-0000-000000000016', 'ORD-000016', '10000000-0000-0000-0000-000000000006', 'hoa.vu@email.com', 'PAID',
 7289000, 0, 0, 0, 7289000, 'VND',
 'Vũ Thị Hoa', '0901000006', '55 Phan Đình Phùng', 'Phường 15, Quận Phú Nhuận', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-02-05 14:10:00+07',
 '2026-02-05 14:00:00+07', '2026-02-06 09:00:00+07', 0, false),

-- #17: Sạc nhanh 65W
('20000000-0000-0000-0000-000000000017', 'ORD-000017', '10000000-0000-0000-0000-000000000007', 'hung.dang@email.com', 'PAID',
 890000, 0, 30000, 0, 920000, 'VND',
 'Đặng Quốc Hùng', '0901000007', '90 Lê Duẩn', 'Phường Bến Nghé, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'COD', NULL,
 '2026-02-07 10:20:00+07', '2026-02-08 08:00:00+07', 0, false),

-- #18: Headphone ANC + Monitor Gaming 24"
('20000000-0000-0000-0000-000000000018', 'ORD-000018', '10000000-0000-0000-0000-000000000001', 'an.nguyen@email.com', 'PAID',
 9980000, 0, 0, 0, 9980000, 'VND',
 'Nguyễn Văn An', '0901000001', '45 Nguyễn Chí Thanh', 'Phường Láng Hạ', 'Hà Nội', 'Hà Nội', 'Việt Nam', '100000',
 'VNPAY', '2026-02-08 16:30:00+07',
 '2026-02-08 16:20:00+07', '2026-02-09 10:00:00+07', 0, false),

-- #19: Camera IP 2K x2
('20000000-0000-0000-0000-000000000019', 'ORD-000019', '10000000-0000-0000-0000-000000000003', 'cuong.le@email.com', 'PAID',
 1780000, 0, 30000, 0, 1810000, 'VND',
 'Lê Hoàng Cường', '0901000003', '78 Trần Phú', 'Phường Hải Châu 1', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', '550000',
 'BANK_TRANSFER', '2026-02-09 09:00:00+07',
 '2026-02-09 08:50:00+07', '2026-02-10 08:00:00+07', 0, false);

-- ============ PENDING orders (5) — Feb 8-12 ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method,
    created_at, updated_at, version, is_deleted) VALUES
-- #20: Earbuds Lite
('20000000-0000-0000-0000-000000000020', 'ORD-000020', '10000000-0000-0000-0000-000000000003', 'cuong.le@email.com', 'PENDING',
 790000, 0, 30000, 0, 820000, 'VND',
 'Lê Hoàng Cường', '0901000003', '78 Trần Phú', 'Phường Hải Châu 1', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', '550000',
 'COD',
 '2026-02-08 19:00:00+07', '2026-02-08 19:00:00+07', 0, false),

-- #21: TechHub Pro 128GB
('20000000-0000-0000-0000-000000000021', 'ORD-000021', '10000000-0000-0000-0000-000000000005', 'duc.hoang@email.com', 'PENDING',
 18990000, 0, 0, 0, 18990000, 'VND',
 'Hoàng Minh Đức', '0901000005', '168 Hai Bà Trưng', 'Phường Đa Kao, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY',
 '2026-02-09 14:30:00+07', '2026-02-09 14:30:00+07', 0, false),

-- #22: Game Controller Pro
('20000000-0000-0000-0000-000000000022', 'ORD-000022', '10000000-0000-0000-0000-000000000002', 'binh.tran@email.com', 'PENDING',
 1290000, 0, 30000, 0, 1320000, 'VND',
 'Trần Thị Bình', '0901000002', '120 Lê Lợi', 'Phường Bến Thành, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'COD',
 '2026-02-10 08:15:00+07', '2026-02-10 08:15:00+07', 0, false),

-- #23: Camera IP + Smart Plug x3
('20000000-0000-0000-0000-000000000023', 'ORD-000023', '10000000-0000-0000-0000-000000000008', 'mai.bui@email.com', 'PENDING',
 1760000, 0, 30000, 0, 1790000, 'VND',
 'Bùi Thị Mai', '0901000008', '33 Quang Trung', 'Phường Ngô Quyền', 'Hải Phòng', 'Hải Phòng', 'Việt Nam', '180000',
 'VNPAY',
 '2026-02-11 10:45:00+07', '2026-02-11 10:45:00+07', 0, false),

-- #24: Smart Lock Fingerprint
('20000000-0000-0000-0000-000000000024', 'ORD-000024', '10000000-0000-0000-0000-000000000004', 'dung.pham@email.com', 'PENDING',
 3990000, 0, 0, 0, 3990000, 'VND',
 'Phạm Thị Dung', '0901000004', '25 Nguyễn Trãi', 'Phường 2, Quận 5', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'BANK_TRANSFER',
 '2026-02-12 07:30:00+07', '2026-02-12 07:30:00+07', 0, false);

-- ============ CANCELLED orders (4) ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method, cancelled_at, cancellation_reason,
    created_at, updated_at, version, is_deleted) VALUES
-- #25: TechHub Pro Max 256GB — cancelled by customer
('20000000-0000-0000-0000-000000000025', 'ORD-000025', '10000000-0000-0000-0000-000000000007', 'hung.dang@email.com', 'CANCELLED',
 24990000, 0, 0, 0, 24990000, 'VND',
 'Đặng Quốc Hùng', '0901000007', '90 Lê Duẩn', 'Phường Bến Nghé, Quận 1', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'VNPAY', '2026-01-20 10:00:00+07', 'Khách hàng đổi ý, muốn chờ phiên bản mới',
 '2026-01-18 09:00:00+07', '2026-01-20 10:00:00+07', 0, false),

-- #26: Gaming X16 — cancelled, out of stock
('20000000-0000-0000-0000-000000000026', 'ORD-000026', '10000000-0000-0000-0000-000000000006', 'hoa.vu@email.com', 'CANCELLED',
 35990000, 0, 0, 0, 35990000, 'VND',
 'Vũ Thị Hoa', '0901000006', '55 Phan Đình Phùng', 'Phường 15, Quận Phú Nhuận', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'BANK_TRANSFER', '2026-01-25 14:30:00+07', 'Hết hàng, không thể đáp ứng đơn',
 '2026-01-22 11:00:00+07', '2026-01-25 14:30:00+07', 0, false),

-- #27: Tab Mini 8 — cancelled, payment failed
('20000000-0000-0000-0000-000000000027', 'ORD-000027', '10000000-0000-0000-0000-000000000001', 'an.nguyen@email.com', 'CANCELLED',
 6990000, 0, 0, 0, 6990000, 'VND',
 'Nguyễn Văn An', '0901000001', '45 Nguyễn Chí Thanh', 'Phường Láng Hạ', 'Hà Nội', 'Hà Nội', 'Việt Nam', '100000',
 'VNPAY', '2026-02-02 12:00:00+07', 'Thanh toán không thành công sau 3 lần thử',
 '2026-02-01 18:00:00+07', '2026-02-02 12:00:00+07', 0, false),

-- #28: Sạc 65W + Cable — cancelled, duplicate order
('20000000-0000-0000-0000-000000000028', 'ORD-000028', '10000000-0000-0000-0000-000000000004', 'dung.pham@email.com', 'CANCELLED',
 1089000, 0, 30000, 0, 1119000, 'VND',
 'Phạm Thị Dung', '0901000004', '25 Nguyễn Trãi', 'Phường 2, Quận 5', 'Hồ Chí Minh', 'Hồ Chí Minh', 'Việt Nam', '700000',
 'COD', '2026-02-06 09:00:00+07', 'Đơn hàng trùng lặp',
 '2026-02-05 22:00:00+07', '2026-02-06 09:00:00+07', 0, false);

-- ============ REFUNDED orders (2) ============

INSERT INTO orders (id, order_number, user_id, user_email, status, subtotal, discount_amount, shipping_amount, tax_amount, total_amount, currency,
    shipping_full_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_city, shipping_state, shipping_country, shipping_postal_code,
    payment_method, paid_at, shipped_at, delivered_at,
    created_at, updated_at, version, is_deleted) VALUES
-- #29: TechHub Lite 64GB — refunded, defective
('20000000-0000-0000-0000-000000000029', 'ORD-000029', '10000000-0000-0000-0000-000000000003', 'cuong.le@email.com', 'REFUNDED',
 7990000, 0, 0, 0, 7990000, 'VND',
 'Lê Hoàng Cường', '0901000003', '78 Trần Phú', 'Phường Hải Châu 1', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', '550000',
 'VNPAY', '2026-01-09 10:00:00+07', '2026-01-11 08:00:00+07', '2026-01-14 15:00:00+07',
 '2026-01-09 09:50:00+07', '2026-01-28 11:00:00+07', 0, false),

-- #30: Buds Pro — refunded, wrong product
('20000000-0000-0000-0000-000000000030', 'ORD-000030', '10000000-0000-0000-0000-000000000008', 'mai.bui@email.com', 'REFUNDED',
 3490000, 0, 30000, 0, 3520000, 'VND',
 'Bùi Thị Mai', '0901000008', '33 Quang Trung', 'Phường Ngô Quyền', 'Hải Phòng', 'Hải Phòng', 'Việt Nam', '180000',
 'VNPAY', '2026-01-20 14:00:00+07', '2026-01-22 08:00:00+07', '2026-01-25 09:00:00+07',
 '2026-01-20 13:50:00+07', '2026-02-01 10:30:00+07', 0, false);

-- =====================================================
-- Order Items (product_id references product-service seed data)
-- =====================================================

INSERT INTO order_items (id, order_id, product_id, product_name, product_sku, quantity, unit_price, discount_amount, subtotal, created_at, updated_at, version, is_deleted) VALUES
-- Order #1: iPhone 17 + Ốp lưng
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'Apple iPhone 17', 'TIKI-278630241', 1, 23990000, 0, 23990000, '2026-01-05 10:15:00+07', '2026-01-05 10:15:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000007', 'Ốp lưng TechHub Pro Max Silicon', 'TH-CASE-PM-SIL', 1, 299000, 0, 299000, '2026-01-05 10:15:00+07', '2026-01-05 10:15:00+07', 0, false),

-- Order #2: iPhone 17 Pro
(gen_random_uuid(), '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', 'Apple iPhone 17 Pro', 'TIKI-278628812', 1, 34990000, 0, 34990000, '2026-01-06 13:45:00+07', '2026-01-06 13:45:00+07', 0, false),

-- Order #3: Book Air 14
(gen_random_uuid(), '20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000011', 'TechHub Book Air 14 i5/8GB/256GB', 'TH-BA14-I5', 1, 18990000, 0, 18990000, '2026-01-08 09:00:00+07', '2026-01-08 09:00:00+07', 0, false),

-- Order #4: Buds Pro + Cable USB-C
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000015', 'TechHub Buds Pro ANC', 'TH-BUDS-PRO', 1, 3490000, 0, 3490000, '2026-01-10 20:30:00+07', '2026-01-10 20:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000009', 'Cáp USB-C TechHub 100W 2m', 'TH-CABLE-100W', 1, 199000, 0, 199000, '2026-01-10 20:30:00+07', '2026-01-10 20:30:00+07', 0, false),

-- Order #5: Book Pro 15
(gen_random_uuid(), '20000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000010', 'TechHub Book Pro 15 i7/16GB/512GB', 'TH-BP15-I7', 1, 32990000, 0, 32990000, '2026-01-12 15:45:00+07', '2026-01-12 15:45:00+07', 0, false),

-- Order #6: Watch Pro + Band Fitness
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000020', 'TechHub Watch Pro AMOLED', 'TH-WATCH-PRO', 1, 4990000, 0, 4990000, '2026-01-14 10:50:00+07', '2026-01-14 10:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000021', 'TechHub Band Fitness', 'TH-BAND-FIT', 1, 990000, 0, 990000, '2026-01-14 10:50:00+07', '2026-01-14 10:50:00+07', 0, false),

-- Order #7: Monitor 27" 4K + Keyboard
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000013', 'TechHub Monitor 27" 4K IPS', 'TH-MON27-4K', 1, 8990000, 0, 8990000, '2026-01-16 07:50:00+07', '2026-01-16 07:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000023', 'TechHub Keyboard Mechanical RGB', 'TH-KB-MECH', 1, 1890000, 0, 1890000, '2026-01-16 07:50:00+07', '2026-01-16 07:50:00+07', 0, false),

-- Order #8: Gaming X16
(gen_random_uuid(), '20000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000012', 'TechHub Gaming X16 RTX4060', 'TH-GX16-4060', 1, 35990000, 0, 35990000, '2026-01-28 14:50:00+07', '2026-01-28 14:50:00+07', 0, false),

-- Order #9: Tab Pro 11
(gen_random_uuid(), '20000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000005', 'TechHub Tab Pro 11 256GB', 'TH-TP11-256', 1, 16990000, 0, 16990000, '2026-01-30 09:20:00+07', '2026-01-30 09:20:00+07', 0, false),

-- Order #10: Headphone ANC + Speaker 20W
(gen_random_uuid(), '20000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000016', 'TechHub Headphone Over-ear ANC', 'TH-HP-ANC', 1, 4990000, 0, 4990000, '2026-02-01 11:50:00+07', '2026-02-01 11:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000018', 'TechHub Speaker Bluetooth 20W', 'TH-SPK-20W', 1, 1490000, 0, 1490000, '2026-02-01 11:50:00+07', '2026-02-01 11:50:00+07', 0, false),

-- Order #11: Note 128GB
(gen_random_uuid(), '20000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000004', 'TechHub Note 128GB', 'TH-SN-128', 1, 14990000, 0, 14990000, '2026-02-03 16:10:00+07', '2026-02-03 16:10:00+07', 0, false),

-- Order #12: Pro Max 256GB
(gen_random_uuid(), '20000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000001', 'TechHub Pro Max 256GB', 'TH-SPM-256', 1, 24990000, 0, 24990000, '2026-02-01 08:45:00+07', '2026-02-01 08:45:00+07', 0, false),

-- Order #13: Soundbar 2.1 + Earbuds Lite
(gen_random_uuid(), '20000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000019', 'TechHub Soundbar 2.1 150W', 'TH-SB-150W', 1, 3990000, 0, 3990000, '2026-02-03 15:30:00+07', '2026-02-03 15:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000017', 'TechHub Earbuds Lite', 'TH-BUDS-LITE', 1, 790000, 0, 790000, '2026-02-03 15:30:00+07', '2026-02-03 15:30:00+07', 0, false),

-- Order #14: Gaming Chair
(gen_random_uuid(), '20000000-0000-0000-0000-000000000014', '30000000-0000-0000-0000-000000000024', 'TechHub Gaming Chair Ergonomic', 'TH-CHAIR-ERG', 1, 4990000, 0, 4990000, '2026-02-05 10:50:00+07', '2026-02-05 10:50:00+07', 0, false),

-- Order #15: Monitor Gaming 24"
(gen_random_uuid(), '20000000-0000-0000-0000-000000000015', '30000000-0000-0000-0000-000000000014', 'TechHub Monitor Gaming 24" 165Hz', 'TH-MON24-165', 1, 4990000, 0, 4990000, '2026-02-06 16:50:00+07', '2026-02-06 16:50:00+07', 0, false),

-- Order #16: Tab Mini 8 + Ốp lưng
(gen_random_uuid(), '20000000-0000-0000-0000-000000000016', '30000000-0000-0000-0000-000000000006', 'TechHub Tab Mini 8 64GB', 'TH-TM8-64', 1, 6990000, 0, 6990000, '2026-02-05 14:00:00+07', '2026-02-05 14:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000016', '30000000-0000-0000-0000-000000000007', 'Ốp lưng TechHub Pro Max Silicon', 'TH-CASE-PM-SIL', 1, 299000, 0, 299000, '2026-02-05 14:00:00+07', '2026-02-05 14:00:00+07', 0, false),

-- Order #17: Sạc nhanh 65W
(gen_random_uuid(), '20000000-0000-0000-0000-000000000017', '30000000-0000-0000-0000-000000000008', 'Sạc nhanh TechHub 65W GaN', 'TH-CHG-65W', 1, 890000, 0, 890000, '2026-02-07 10:20:00+07', '2026-02-07 10:20:00+07', 0, false),

-- Order #18: Headphone ANC + Monitor Gaming 24"
(gen_random_uuid(), '20000000-0000-0000-0000-000000000018', '30000000-0000-0000-0000-000000000016', 'TechHub Headphone Over-ear ANC', 'TH-HP-ANC', 1, 4990000, 0, 4990000, '2026-02-08 16:20:00+07', '2026-02-08 16:20:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000018', '30000000-0000-0000-0000-000000000014', 'TechHub Monitor Gaming 24" 165Hz', 'TH-MON24-165', 1, 4990000, 0, 4990000, '2026-02-08 16:20:00+07', '2026-02-08 16:20:00+07', 0, false),

-- Order #19: Camera IP 2K x2
(gen_random_uuid(), '20000000-0000-0000-0000-000000000019', '30000000-0000-0000-0000-000000000025', 'TechHub Camera IP 2K WiFi', 'TH-CAM-2K', 2, 890000, 0, 1780000, '2026-02-09 08:50:00+07', '2026-02-09 08:50:00+07', 0, false),

-- Order #20: Earbuds Lite
(gen_random_uuid(), '20000000-0000-0000-0000-000000000020', '30000000-0000-0000-0000-000000000017', 'TechHub Earbuds Lite', 'TH-BUDS-LITE', 1, 790000, 0, 790000, '2026-02-08 19:00:00+07', '2026-02-08 19:00:00+07', 0, false),

-- Order #21: TechHub Pro 128GB
(gen_random_uuid(), '20000000-0000-0000-0000-000000000021', '30000000-0000-0000-0000-000000000002', 'TechHub Pro 128GB', 'TH-SP-128', 1, 18990000, 0, 18990000, '2026-02-09 14:30:00+07', '2026-02-09 14:30:00+07', 0, false),

-- Order #22: Game Controller Pro
(gen_random_uuid(), '20000000-0000-0000-0000-000000000022', '30000000-0000-0000-0000-000000000022', 'TechHub Game Controller Pro', 'TH-CTRL-PRO', 1, 1290000, 0, 1290000, '2026-02-10 08:15:00+07', '2026-02-10 08:15:00+07', 0, false),

-- Order #23: Camera IP + Smart Plug x3
(gen_random_uuid(), '20000000-0000-0000-0000-000000000023', '30000000-0000-0000-0000-000000000025', 'TechHub Camera IP 2K WiFi', 'TH-CAM-2K', 1, 890000, 0, 890000, '2026-02-11 10:45:00+07', '2026-02-11 10:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000023', '30000000-0000-0000-0000-000000000027', 'TechHub Smart Plug WiFi 16A', 'TH-PLUG-16A', 3, 290000, 0, 870000, '2026-02-11 10:45:00+07', '2026-02-11 10:45:00+07', 0, false),

-- Order #24: Smart Lock
(gen_random_uuid(), '20000000-0000-0000-0000-000000000024', '30000000-0000-0000-0000-000000000026', 'TechHub Smart Lock Fingerprint', 'TH-LOCK-FP', 1, 3990000, 0, 3990000, '2026-02-12 07:30:00+07', '2026-02-12 07:30:00+07', 0, false),

-- Order #25: Pro Max 256GB (cancelled)
(gen_random_uuid(), '20000000-0000-0000-0000-000000000025', '30000000-0000-0000-0000-000000000001', 'TechHub Pro Max 256GB', 'TH-SPM-256', 1, 24990000, 0, 24990000, '2026-01-18 09:00:00+07', '2026-01-18 09:00:00+07', 0, false),

-- Order #26: Gaming X16 (cancelled)
(gen_random_uuid(), '20000000-0000-0000-0000-000000000026', '30000000-0000-0000-0000-000000000012', 'TechHub Gaming X16 RTX4060', 'TH-GX16-4060', 1, 35990000, 0, 35990000, '2026-01-22 11:00:00+07', '2026-01-22 11:00:00+07', 0, false),

-- Order #27: Tab Mini 8 (cancelled)
(gen_random_uuid(), '20000000-0000-0000-0000-000000000027', '30000000-0000-0000-0000-000000000006', 'TechHub Tab Mini 8 64GB', 'TH-TM8-64', 1, 6990000, 0, 6990000, '2026-02-01 18:00:00+07', '2026-02-01 18:00:00+07', 0, false),

-- Order #28: Sạc 65W + Cable (cancelled)
(gen_random_uuid(), '20000000-0000-0000-0000-000000000028', '30000000-0000-0000-0000-000000000008', 'Sạc nhanh TechHub 65W GaN', 'TH-CHG-65W', 1, 890000, 0, 890000, '2026-02-05 22:00:00+07', '2026-02-05 22:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000028', '30000000-0000-0000-0000-000000000009', 'Cáp USB-C TechHub 100W 2m', 'TH-CABLE-100W', 1, 199000, 0, 199000, '2026-02-05 22:00:00+07', '2026-02-05 22:00:00+07', 0, false),

-- Order #29: Lite 64GB (refunded)
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', '30000000-0000-0000-0000-000000000003', 'TechHub Lite 64GB', 'TH-SL-64', 1, 7990000, 0, 7990000, '2026-01-09 09:50:00+07', '2026-01-09 09:50:00+07', 0, false),

-- Order #30: Buds Pro (refunded)
(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', '30000000-0000-0000-0000-000000000015', 'TechHub Buds Pro ANC', 'TH-BUDS-PRO', 1, 3490000, 0, 3490000, '2026-01-20 13:50:00+07', '2026-01-20 13:50:00+07', 0, false);

-- =====================================================
-- Order Status History
-- NOTE: V9 normalized CONFIRMED -> PAID in previous_status and new_status
-- =====================================================

-- DELIVERED orders (#1-#7): PENDING -> PAID -> PROCESSING -> SHIPPED -> DELIVERED
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
-- Order #1
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-05 10:15:00+07', '2026-01-05 10:15:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-05 10:35:00+07', '2026-01-05 10:35:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-06 08:00:00+07', '2026-01-06 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', 'PROCESSING', 'SHIPPED', 'Đã giao cho đơn vị vận chuyển GHN', '2026-01-07 08:00:00+07', '2026-01-07 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000001', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-10 14:20:00+07', '2026-01-10 14:20:00+07', 0, false),
-- Order #2
(gen_random_uuid(), '20000000-0000-0000-0000-000000000002', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-06 13:45:00+07', '2026-01-06 13:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000002', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-06 14:05:00+07', '2026-01-06 14:05:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000002', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-07 08:30:00+07', '2026-01-07 08:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000002', 'PROCESSING', 'SHIPPED', 'Đã giao cho đơn vị vận chuyển GHN', '2026-01-08 09:30:00+07', '2026-01-08 09:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000002', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-12 16:45:00+07', '2026-01-12 16:45:00+07', 0, false),
-- Order #3
(gen_random_uuid(), '20000000-0000-0000-0000-000000000003', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-08 09:00:00+07', '2026-01-08 09:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000003', 'PENDING', 'PAID', 'Đã xác nhận chuyển khoản', '2026-01-08 09:25:00+07', '2026-01-08 09:25:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000003', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-09 07:00:00+07', '2026-01-09 07:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000003', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHTK', '2026-01-10 07:00:00+07', '2026-01-10 07:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000003', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-15 11:30:00+07', '2026-01-15 11:30:00+07', 0, false),
-- Order #4
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-10 20:30:00+07', '2026-01-10 20:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', 'PENDING', 'PAID', 'Đơn hàng COD đã xác nhận', '2026-01-10 20:45:00+07', '2026-01-10 20:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-11 07:00:00+07', '2026-01-11 07:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', 'PROCESSING', 'SHIPPED', 'Đã giao cho Viettel Post', '2026-01-11 08:00:00+07', '2026-01-11 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000004', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công, đã thu COD', '2026-01-16 09:15:00+07', '2026-01-16 09:15:00+07', 0, false),
-- Order #5
(gen_random_uuid(), '20000000-0000-0000-0000-000000000005', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-12 15:45:00+07', '2026-01-12 15:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000005', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-12 16:05:00+07', '2026-01-12 16:05:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000005', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-13 08:00:00+07', '2026-01-13 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000005', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHN', '2026-01-14 10:00:00+07', '2026-01-14 10:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000005', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-18 13:00:00+07', '2026-01-18 13:00:00+07', 0, false),
-- Order #6
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-14 10:50:00+07', '2026-01-14 10:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-14 11:10:00+07', '2026-01-14 11:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-15 08:00:00+07', '2026-01-15 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHTK', '2026-01-16 08:30:00+07', '2026-01-16 08:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000006', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-20 10:00:00+07', '2026-01-20 10:00:00+07', 0, false),
-- Order #7
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-16 07:50:00+07', '2026-01-16 07:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', 'PENDING', 'PAID', 'Đã xác nhận chuyển khoản', '2026-01-16 08:15:00+07', '2026-01-16 08:15:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-17 07:00:00+07', '2026-01-17 07:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', 'PROCESSING', 'SHIPPED', 'Đã giao cho J&T Express', '2026-01-18 07:45:00+07', '2026-01-18 07:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000007', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-22 15:30:00+07', '2026-01-22 15:30:00+07', 0, false);

-- SHIPPED orders (#8-#11): PENDING -> PAID -> PROCESSING -> SHIPPED
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
(gen_random_uuid(), '20000000-0000-0000-0000-000000000008', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-28 14:50:00+07', '2026-01-28 14:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000008', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-28 15:10:00+07', '2026-01-28 15:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000008', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-29 08:00:00+07', '2026-01-29 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000008', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHN', '2026-02-03 09:00:00+07', '2026-02-03 09:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000009', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-30 09:20:00+07', '2026-01-30 09:20:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000009', 'PENDING', 'PAID', 'Đã xác nhận chuyển khoản', '2026-01-30 09:45:00+07', '2026-01-30 09:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000009', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-31 08:00:00+07', '2026-01-31 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000009', 'PROCESSING', 'SHIPPED', 'Đã giao cho Viettel Post', '2026-02-05 08:00:00+07', '2026-02-05 08:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000010', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-01 11:50:00+07', '2026-02-01 11:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000010', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-02-01 12:10:00+07', '2026-02-01 12:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000010', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-02-02 08:00:00+07', '2026-02-02 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000010', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHTK', '2026-02-07 10:30:00+07', '2026-02-07 10:30:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000011', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-03 16:10:00+07', '2026-02-03 16:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000011', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-02-03 16:30:00+07', '2026-02-03 16:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000011', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-02-04 08:00:00+07', '2026-02-04 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000011', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHN', '2026-02-09 07:30:00+07', '2026-02-09 07:30:00+07', 0, false);

-- PROCESSING orders (#12-#15): PENDING -> PAID -> PROCESSING
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
(gen_random_uuid(), '20000000-0000-0000-0000-000000000012', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-01 08:45:00+07', '2026-02-01 08:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000012', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-02-01 09:05:00+07', '2026-02-01 09:05:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000012', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-02-06 14:00:00+07', '2026-02-06 14:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000013', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-03 15:30:00+07', '2026-02-03 15:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000013', 'PENDING', 'PAID', 'Đơn hàng COD đã xác nhận', '2026-02-03 15:45:00+07', '2026-02-03 15:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000013', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-02-07 10:00:00+07', '2026-02-07 10:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000014', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-05 10:50:00+07', '2026-02-05 10:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000014', 'PENDING', 'PAID', 'Đã xác nhận chuyển khoản', '2026-02-05 11:10:00+07', '2026-02-05 11:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000014', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-02-08 09:00:00+07', '2026-02-08 09:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000015', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-06 16:50:00+07', '2026-02-06 16:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000015', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-02-06 17:10:00+07', '2026-02-06 17:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000015', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-02-09 08:30:00+07', '2026-02-09 08:30:00+07', 0, false);

-- PAID orders (#16-#19): PENDING -> PAID (originally CONFIRMED, normalized by V9)
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
(gen_random_uuid(), '20000000-0000-0000-0000-000000000016', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-05 14:00:00+07', '2026-02-05 14:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000016', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-02-06 09:00:00+07', '2026-02-06 09:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000017', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-07 10:20:00+07', '2026-02-07 10:20:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000017', 'PENDING', 'PAID', 'Đơn hàng COD đã xác nhận', '2026-02-08 08:00:00+07', '2026-02-08 08:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000018', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-08 16:20:00+07', '2026-02-08 16:20:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000018', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-02-09 10:00:00+07', '2026-02-09 10:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000019', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-09 08:50:00+07', '2026-02-09 08:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000019', 'PENDING', 'PAID', 'Đã xác nhận chuyển khoản', '2026-02-10 08:00:00+07', '2026-02-10 08:00:00+07', 0, false);

-- PENDING orders (#20-#24): just PENDING
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
(gen_random_uuid(), '20000000-0000-0000-0000-000000000020', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-08 19:00:00+07', '2026-02-08 19:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000021', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-09 14:30:00+07', '2026-02-09 14:30:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000022', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-10 08:15:00+07', '2026-02-10 08:15:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000023', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-11 10:45:00+07', '2026-02-11 10:45:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000024', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-12 07:30:00+07', '2026-02-12 07:30:00+07', 0, false);

-- CANCELLED orders (#25-#28): PENDING -> CANCELLED
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
(gen_random_uuid(), '20000000-0000-0000-0000-000000000025', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-18 09:00:00+07', '2026-01-18 09:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000025', 'PENDING', 'CANCELLED', 'Khách hàng đổi ý, muốn chờ phiên bản mới', '2026-01-20 10:00:00+07', '2026-01-20 10:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000026', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-22 11:00:00+07', '2026-01-22 11:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000026', 'PENDING', 'CANCELLED', 'Hết hàng, không thể đáp ứng đơn', '2026-01-25 14:30:00+07', '2026-01-25 14:30:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000027', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-01 18:00:00+07', '2026-02-01 18:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000027', 'PENDING', 'CANCELLED', 'Thanh toán không thành công sau 3 lần thử', '2026-02-02 12:00:00+07', '2026-02-02 12:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000028', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-02-05 22:00:00+07', '2026-02-05 22:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000028', 'PENDING', 'CANCELLED', 'Đơn hàng trùng lặp', '2026-02-06 09:00:00+07', '2026-02-06 09:00:00+07', 0, false);

-- REFUNDED orders (#29-#30): PENDING -> PAID -> ... -> DELIVERED -> REFUNDED
INSERT INTO order_status_history (id, order_id, previous_status, new_status, comment, created_at, updated_at, version, is_deleted) VALUES
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-09 09:50:00+07', '2026-01-09 09:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-09 10:10:00+07', '2026-01-09 10:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-10 08:00:00+07', '2026-01-10 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', 'PROCESSING', 'SHIPPED', 'Đã giao cho GHN', '2026-01-11 08:00:00+07', '2026-01-11 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-14 15:00:00+07', '2026-01-14 15:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000029', 'DELIVERED', 'REFUNDED', 'Sản phẩm bị lỗi màn hình, hoàn tiền toàn bộ', '2026-01-28 11:00:00+07', '2026-01-28 11:00:00+07', 0, false),

(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', NULL, 'PENDING', 'Đơn hàng được tạo', '2026-01-20 13:50:00+07', '2026-01-20 13:50:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', 'PENDING', 'PAID', 'Đã xác nhận thanh toán', '2026-01-20 14:10:00+07', '2026-01-20 14:10:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', 'PAID', 'PROCESSING', 'Đang chuẩn bị hàng', '2026-01-21 08:00:00+07', '2026-01-21 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', 'PROCESSING', 'SHIPPED', 'Đã giao cho Viettel Post', '2026-01-22 08:00:00+07', '2026-01-22 08:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', 'SHIPPED', 'DELIVERED', 'Giao hàng thành công', '2026-01-25 09:00:00+07', '2026-01-25 09:00:00+07', 0, false),
(gen_random_uuid(), '20000000-0000-0000-0000-000000000030', 'DELIVERED', 'REFUNDED', 'Giao nhầm sản phẩm, hoàn tiền toàn bộ', '2026-02-01 10:30:00+07', '2026-02-01 10:30:00+07', 0, false);

-- =====================================================
-- Advance the order number sequence past seeded data
-- =====================================================
SELECT setval('order_number_seq', 30);
