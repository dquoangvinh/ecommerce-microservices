-- =====================================================
-- Inventory Service — Consolidated Schema
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Warehouses
-- =====================================================
CREATE TABLE warehouses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    code VARCHAR(20) NOT NULL UNIQUE,
    address VARCHAR(500),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    contact_phone VARCHAR(20),
    contact_email VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT true,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    priority INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_warehouses_code ON warehouses(code);
CREATE INDEX idx_warehouses_active ON warehouses(is_active);

CREATE TRIGGER update_warehouses_updated_at
    BEFORE UPDATE ON warehouses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Inventory items
-- =====================================================
CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL,
    sku VARCHAR(50),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    quantity_available INTEGER NOT NULL DEFAULT 0,
    quantity_reserved INTEGER NOT NULL DEFAULT 0,
    quantity_on_hand INTEGER NOT NULL DEFAULT 0,
    reorder_point INTEGER,
    reorder_quantity INTEGER,
    low_stock_threshold INTEGER,
    status VARCHAR(20) NOT NULL DEFAULT 'IN_STOCK',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT unique_product_warehouse UNIQUE (product_id, warehouse_id)
);

CREATE INDEX idx_inventory_product_id ON inventory_items(product_id);
CREATE INDEX idx_inventory_sku ON inventory_items(sku);
CREATE INDEX idx_inventory_warehouse_id ON inventory_items(warehouse_id);
CREATE INDEX idx_inventory_status ON inventory_items(status);

CREATE TRIGGER update_inventory_items_updated_at
    BEFORE UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Stock reservations
-- =====================================================
CREATE TABLE stock_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    quantity INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    released_at TIMESTAMP WITH TIME ZONE,
    reason VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_reservation_order_id ON stock_reservations(order_id);
CREATE INDEX idx_reservation_status ON stock_reservations(status);
CREATE INDEX idx_reservation_expires_at ON stock_reservations(expires_at);
CREATE INDEX idx_reservation_inventory_item ON stock_reservations(inventory_item_id);

CREATE TRIGGER update_stock_reservations_updated_at
    BEFORE UPDATE ON stock_reservations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Stock movements
-- =====================================================
CREATE TABLE stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    movement_type VARCHAR(30) NOT NULL,
    quantity INTEGER NOT NULL,
    quantity_before INTEGER NOT NULL,
    quantity_after INTEGER NOT NULL,
    reference_id UUID,
    reference_type VARCHAR(50),
    notes VARCHAR(500),
    performed_by UUID,
    created_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    version BIGINT DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_movement_type ON stock_movements(movement_type);
CREATE INDEX idx_movement_reference_id ON stock_movements(reference_id);
CREATE INDEX idx_movement_created_at ON stock_movements(created_at DESC);
CREATE INDEX idx_movement_inventory_item ON stock_movements(inventory_item_id);

CREATE TRIGGER update_stock_movements_updated_at
    BEFORE UPDATE ON stock_movements
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Outbox events (Transactional Outbox pattern)
-- =====================================================
CREATE TABLE outbox_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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
-- Seed: Default warehouse
-- =====================================================
INSERT INTO warehouses (id, name, code, address, city, country, is_active, is_primary, priority) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Main Warehouse', 'WH-MAIN', '123 Warehouse Street', 'Ho Chi Minh City', 'Vietnam', true, true, 1);

-- =====================================================
-- Seed: 27 inventory items (Main Warehouse)
-- =====================================================
INSERT INTO inventory_items (id, product_id, sku, warehouse_id, quantity_available, quantity_reserved, quantity_on_hand, reorder_point, reorder_quantity, low_stock_threshold, status, is_deleted) VALUES
    ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'TH-SPM-256',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 75,  5,  80,  20,  50,  30,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'TH-SP-128',       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 120, 10, 130, 30,  60,  40,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', 'TH-SL-64',        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 200, 15, 215, 50,  100, 60,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000004', 'TH-SN-128',       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 85,  5,  90,  25,  50,  35,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000005', 'TH-TP11-256',     'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 60,  5,  65,  15,  40,  25,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000006', 'TH-TM8-64',       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 90,  8,  98,  25,  50,  35,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000007', 'TH-CASE-PM-SIL',  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 450, 20, 470, 100, 200, 150, 'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000008', 'TH-CHG-65W',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 280, 15, 295, 70,  150, 100, 'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000009', 'TH-CABLE-100W',   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 500, 25, 525, 120, 250, 150, 'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000010', 'TH-BP15-I7',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 35,  3,  38,  10,  25,  15,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000011', 'TH-BA14-I5',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 50,  5,  55,  15,  30,  20,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000012', 'TH-GX16-4060',    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 25,  2,  27,  8,   20,  12,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000013', 'TH-MON27-4K',     'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 70,  5,  75,  20,  40,  30,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000014', '30000000-0000-0000-0000-000000000014', 'TH-MON24-165',    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 95,  8,  103, 25,  50,  35,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000015', '30000000-0000-0000-0000-000000000015', 'TH-BUDS-PRO',     'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 180, 15, 195, 50,  100, 70,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000016', '30000000-0000-0000-0000-000000000016', 'TH-HP-ANC',       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 110, 10, 120, 30,  60,  45,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000017', '30000000-0000-0000-0000-000000000017', 'TH-BUDS-LITE',    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 350, 25, 375, 80,  150, 120, 'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000018', '30000000-0000-0000-0000-000000000018', 'TH-SPK-20W',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 150, 12, 162, 40,  80,  55,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000019', '30000000-0000-0000-0000-000000000019', 'TH-SB-150W',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 65,  5,  70,  18,  40,  25,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000020', '30000000-0000-0000-0000-000000000020', 'TH-WATCH-PRO',    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 100, 8,  108, 30,  60,  40,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000021', '30000000-0000-0000-0000-000000000021', 'TH-BAND-FIT',     'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 250, 20, 270, 60,  120, 80,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000022', '30000000-0000-0000-0000-000000000022', 'TH-CTRL-PRO',     'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 140, 12, 152, 35,  80,  50,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000023', '30000000-0000-0000-0000-000000000023', 'TH-KB-MECH',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 120, 10, 130, 30,  70,  45,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000024', '30000000-0000-0000-0000-000000000024', 'TH-CHAIR-ERG',    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 30,  2,  32,  10,  25,  15,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000025', '30000000-0000-0000-0000-000000000025', 'TH-CAM-2K',       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 200, 18, 218, 50,  100, 70,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000026', '30000000-0000-0000-0000-000000000026', 'TH-LOCK-FP',      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 75,  6,  81,  20,  45,  30,  'IN_STOCK', false),
    ('40000000-0000-0000-0000-000000000027', '30000000-0000-0000-0000-000000000027', 'TH-PLUG-16A',     'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 400, 30, 430, 100, 200, 150, 'IN_STOCK', false);
