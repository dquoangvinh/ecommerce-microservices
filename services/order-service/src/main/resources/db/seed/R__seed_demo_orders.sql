-- ============================================================
-- Repeatable seed: realistic orders for 90-day revenue chart
-- Only runs in local profile (db/seed/ not included in prod)
-- Re-runs when checksum changes (Flyway repeatable migration)
-- ============================================================

-- Skip if seed data already exists (idempotent)
DO $$
BEGIN
    IF (SELECT COUNT(*) FROM orders WHERE order_number LIKE 'ORD-00300%') > 0 THEN
        RAISE NOTICE 'Seed orders already exist, skipping';
        RETURN;
    END IF;

    -- Temporary table with sample products (from productdb)
    CREATE TEMP TABLE tmp_products (
        idx INT,
        product_id UUID,
        product_name TEXT,
        product_sku TEXT,
        price NUMERIC(12,2)
    ) ON COMMIT DROP;

    INSERT INTO tmp_products VALUES
    (1,  '30000000-0000-0000-0000-000000000001', 'Apple iPhone 17 Pro Max', 'TIKI-278628866', 43990000),
    (2,  '30000000-0000-0000-0000-000000000017', 'Điện thoại Xiaomi Redmi 13x', 'TIKI-278278564', 2740000),
    (3,  '30000000-0000-0000-0000-000000000028', 'Điện thoại Oppo A3 (8GB/128GB)', 'TIKI-278490553', 4539000),
    (4,  '30000000-0000-0000-0000-000000000041', 'Máy tính bảng iPad Pro M5 11 inch WiFi', 'TIKI-278901911', 28990000),
    (5,  '30000000-0000-0000-0000-000000000044', 'Máy Tính Bảng Galaxy Tab S11 Wifi', 'TIKI-278825342', 14250000),
    (6,  '30000000-0000-0000-0000-000000000055', 'Ốp lưng cứng viền dẻo iPhone 17 Pro Max', 'TIKI-278938246', 85000),
    (7,  '30000000-0000-0000-0000-000000000066', 'Ốp lưng Samsung S24 Plus Nillkin', 'TIKI-274211606', 150000),
    (8,  '30000000-0000-0000-0000-000000000070', 'Củ sạc nhanh Anker Zolo 20W', 'TIKI-278717153', 299000),
    (9,  '30000000-0000-0000-0000-000000000079', 'Bộ Sạc Siêu Nhanh 25W Type C', 'TIKI-277729004', 149000),
    (10, '30000000-0000-0000-0000-000000000087', 'Laptop Asus VivoBook X515JA', 'TIKI-189572199', 10350000),
    (11, '30000000-0000-0000-0000-000000000088', 'Laptop MSI Modern 14', 'TIKI-158583026', 14490000),
    (12, '30000000-0000-0000-0000-000000000106', 'Màn hình Gaming LG UltraGear 27G640A', 'TIKI-278618510', 11286000),
    (13, '30000000-0000-0000-0000-000000000116', 'Tai nghe Bluetooth Teement chống ồn', 'TIKI-278901218', 125000),
    (14, '30000000-0000-0000-0000-000000000132', 'Loa Thanh Xiaomi Soundbar Pro 2.0', 'TIKI-278893962', 3090000),
    (15, '30000000-0000-0000-0000-000000000136', 'Apple Watch Series 11 GPS', 'TIKI-278764198', 10990000),
    (16, '30000000-0000-0000-0000-000000000137', 'Apple Watch SE 3 2025 GPS', 'TIKI-278764460', 7690000),
    (17, '30000000-0000-0000-0000-000000000145', 'Chuột Led RGB Không Dây T90', 'TIKI-276815388', 385000),
    (18, '30000000-0000-0000-0000-000000000153', 'Camera IP Wifi TP-Link Tapo C200', 'TIKI-278876410', 335000),
    (19, '30000000-0000-0000-0000-000000000162', 'Samsung Galaxy Watch5 40mm', 'TIKI-196516091', 2990000),
    (20, '30000000-0000-0000-0000-000000000190', 'Máy Hút Bụi Cầm Tay Damas XC628', 'TIKI-72825272', 439000);

    DECLARE
        v_day DATE;
        v_orders_count INT;
        v_order_id UUID;
        v_order_num INT := 3000;
        v_user_ids UUID[] := ARRAY[
            '10000000-0000-0000-0000-000000000001',
            '10000000-0000-0000-0000-000000000002',
            '10000000-0000-0000-0000-000000000003',
            '10000000-0000-0000-0000-000000000004',
            '10000000-0000-0000-0000-000000000005',
            '10000000-0000-0000-0000-000000000006',
            '10000000-0000-0000-0000-000000000007',
            '10000000-0000-0000-0000-000000000008'
        ]::UUID[];
        v_emails TEXT[] := ARRAY[
            'an.nguyen@email.com','binh.tran@email.com','cuong.le@email.com','dung.pham@email.com',
            'duc.hoang@email.com','hoa.vu@email.com','hung.dang@email.com','mai.bui@email.com'
        ];
        v_names TEXT[] := ARRAY[
            'Nguyễn Văn An','Trần Văn Bình','Lê Văn Cường','Phạm Thị Dung',
            'Hoàng Văn Đức','Vũ Thị Hoa','Đặng Văn Hùng','Bùi Thị Mai'
        ];
        v_pms TEXT[] := ARRAY['COD','COD','MOMO','VNPAY','BANK_TRANSFER','COD'];
        v_cities TEXT[] := ARRAY['Hà Nội','Hồ Chí Minh','Đà Nẵng','Hải Phòng','Cần Thơ'];
        v_streets TEXT[] := ARRAY['Lê Lợi','Nguyễn Huệ','Trần Phú','Hai Bà Trưng','Lý Thường Kiệt'];
        v_uid INT;
        v_ts TIMESTAMPTZ;
        v_pm TEXT;
        v_status TEXT;
        v_amount NUMERIC(12,2);
        v_pidx INT;
        v_qty INT;
        v_item_price NUMERIC(12,2);
        v_item_count INT;
        i INT;
        j INT;
        v_p RECORD;
    BEGIN
        FOR v_day IN SELECT d::DATE FROM generate_series(
            CURRENT_DATE - INTERVAL '89 days',
            CURRENT_DATE - INTERVAL '1 day',
            '1 day'
        ) AS d
        LOOP
            -- 2-8 orders/day, fewer on weekends
            v_orders_count := 2 + floor(random() * 7)::INT;
            IF EXTRACT(DOW FROM v_day) IN (0, 6) THEN
                v_orders_count := GREATEST(1, v_orders_count - 2);
            END IF;

            FOR i IN 1..v_orders_count LOOP
                v_order_num := v_order_num + 1;
                v_order_id := gen_random_uuid();
                v_uid := 1 + floor(random() * 8)::INT;
                IF v_uid > 8 THEN v_uid := 8; END IF;
                v_pm := v_pms[1 + floor(random() * 6)::INT];
                v_ts := v_day + (INTERVAL '8 hours' + random() * INTERVAL '14 hours');

                -- 80% COMPLETED, 12% PROCESSING, 8% CANCELLED
                DECLARE v_r DOUBLE PRECISION := random();
                BEGIN
                    IF v_r < 0.80 THEN v_status := 'COMPLETED';
                    ELSIF v_r < 0.92 THEN v_status := 'PROCESSING';
                    ELSE v_status := 'CANCELLED';
                    END IF;
                END;

                -- 1-3 items per order
                v_item_count := 1 + floor(random() * 3)::INT;
                IF v_item_count > 3 THEN v_item_count := 3; END IF;
                v_amount := 0;

                INSERT INTO orders (
                    id, order_number, user_id, user_email, status,
                    subtotal, total_amount, currency, payment_method,
                    shipping_full_name, shipping_phone, shipping_address_line1,
                    shipping_city, shipping_country,
                    created_at, updated_at, version, is_deleted,
                    paid_at, discount_amount, shipping_amount, tax_amount
                ) VALUES (
                    v_order_id,
                    'ORD-' || LPAD(v_order_num::TEXT, 6, '0'),
                    v_user_ids[v_uid], v_emails[v_uid], v_status,
                    0, 0, 'VND', v_pm,
                    v_names[v_uid],
                    '08' || LPAD((10000000 + floor(random()*90000000))::BIGINT::TEXT, 8, '0'),
                    (10 + floor(random()*200))::TEXT || ' ' || v_streets[1 + floor(random()*5)::INT],
                    v_cities[1 + floor(random()*5)::INT],
                    'Việt Nam',
                    v_ts, v_ts, 0, false,
                    CASE WHEN v_status IN ('COMPLETED','PROCESSING') AND v_pm != 'COD'
                         THEN v_ts + INTERVAL '5 minutes' ELSE NULL END,
                    0, 0, 0
                );

                FOR j IN 1..v_item_count LOOP
                    v_pidx := 1 + floor(random() * 20)::INT;
                    IF v_pidx > 20 THEN v_pidx := 20; END IF;
                    SELECT product_id, product_name, product_sku, price
                        INTO v_p FROM tmp_products WHERE idx = v_pidx;
                    v_qty := 1 + floor(random() * 2)::INT;
                    v_item_price := v_p.price * v_qty;
                    v_amount := v_amount + v_item_price;

                    INSERT INTO order_items (
                        id, order_id, product_id, product_name, product_sku,
                        quantity, unit_price, discount_amount, subtotal,
                        created_at, updated_at, version
                    ) VALUES (
                        gen_random_uuid(), v_order_id, v_p.product_id,
                        v_p.product_name, v_p.product_sku,
                        v_qty, v_p.price, 0, v_item_price,
                        v_ts, v_ts, 0
                    );
                END LOOP;

                UPDATE orders SET subtotal = v_amount, total_amount = v_amount
                WHERE id = v_order_id;
            END LOOP;
        END LOOP;

        DROP TABLE IF EXISTS tmp_products;
    END;
END $$;
