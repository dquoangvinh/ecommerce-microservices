-- ==========================================================================
-- User Service — Consolidated Schema (V1 through V23)
-- Represents the FINAL state after all incremental migrations.
--
-- Tables: roles, users, user_roles, addresses, login_audit, outbox_events
-- ==========================================================================

-- =============================================
-- 1. Roles table
-- =============================================
CREATE TABLE roles (
    id          UUID PRIMARY KEY,
    name        VARCHAR(30) NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP,
    created_by  VARCHAR(100),
    updated_by  VARCHAR(100),
    version     BIGINT      DEFAULT 0,
    is_deleted  BOOLEAN     NOT NULL DEFAULT FALSE
);

-- Insert default roles (ROLE_SELLER removed in V12)
INSERT INTO roles (id, name, description, created_at) VALUES
    (gen_random_uuid(), 'ROLE_USER',  'Standard user role',                    CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'ROLE_ADMIN', 'Administrator role with full access',   CURRENT_TIMESTAMP);

-- =============================================
-- 2. Users table
-- =============================================
CREATE TABLE users (
    id                      UUID        PRIMARY KEY,
    keycloak_id             UUID,                                       -- V23: external IdP identity
    username                VARCHAR(50) UNIQUE,                         -- V19: nullable (email is primary identifier)
    email                   VARCHAR(100) NOT NULL UNIQUE,
    password                VARCHAR(255),                               -- V22: nullable for Keycloak-only auth
    full_name               VARCHAR(100),                               -- V19: added
    first_name              VARCHAR(50),
    last_name               VARCHAR(50),
    nickname                VARCHAR(50),                                -- V16: profile field
    date_of_birth           DATE,                                       -- V16: profile field
    gender                  VARCHAR(10),                                -- V16: profile field
    avatar_url              TEXT,
    status                  VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    email_verified          BOOLEAN     NOT NULL DEFAULT FALSE,
    last_login_at           TIMESTAMP,
    failed_login_attempts   INT         DEFAULT 0,                      -- V2: account lockout
    locked_until            TIMESTAMP,                                  -- V2: account lockout
    last_failed_login_at    TIMESTAMP,                                  -- V2: account lockout
    created_at              TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP,
    created_by              VARCHAR(100),
    updated_by              VARCHAR(100),
    version                 BIGINT      DEFAULT 0,
    is_deleted              BOOLEAN     NOT NULL DEFAULT FALSE
);

-- Removed columns (not in final schema):
--   phone           (V1 added, V18 removed)
--   two_factor_*    (V4 added, V10 removed)
--   password_changed_at (V7 added, V13 removed)

-- =============================================
-- 3. User roles junction table
-- =============================================
CREATE TABLE user_roles (
    id          UUID        PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id     UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, role_id)
);

-- =============================================
-- 4. Addresses table (V11: Vietnam format)
-- =============================================
CREATE TABLE addresses (
    id              UUID        PRIMARY KEY,
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type            VARCHAR(20) NOT NULL DEFAULT 'SHIPPING',
    full_name       VARCHAR(100) NOT NULL,                              -- V11: renamed from recipient_name
    phone           VARCHAR(20) NOT NULL,                               -- V11: made NOT NULL
    address_line1   TEXT        NOT NULL,                                -- V11: renamed from street_address
    address_line2   TEXT,                                                -- V11: added
    ward            VARCHAR(100),                                       -- V11: added (Vietnam: Phuong/Xa)
    district        VARCHAR(100),                                       -- V11: renamed from state
    city            VARCHAR(100) NOT NULL,
    postal_code     VARCHAR(20),                                        -- V11: made nullable
    country         VARCHAR(100) NOT NULL DEFAULT 'Vietnam',            -- V11: default Vietnam
    is_default      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP,
    created_by      VARCHAR(100),
    updated_by      VARCHAR(100),
    version         BIGINT      DEFAULT 0,
    is_deleted      BOOLEAN     NOT NULL DEFAULT FALSE
);

-- =============================================
-- 5. Login audit table (V3)
-- =============================================
CREATE TABLE login_audit (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID        REFERENCES users(id) ON DELETE SET NULL,
    username            VARCHAR(50),
    email               VARCHAR(100),
    event_type          VARCHAR(50) NOT NULL,
    ip_address          VARCHAR(45),
    user_agent          TEXT,
    location            VARCHAR(100),
    device_fingerprint  VARCHAR(255),
    success             BOOLEAN     NOT NULL,
    failure_reason      VARCHAR(255),
    metadata            JSONB,
    created_at          TIMESTAMP   DEFAULT NOW()
);

-- =============================================
-- 6. Outbox events table (V21)
-- =============================================
CREATE TABLE outbox_events (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- =============================================
-- Indexes — users
-- =============================================
CREATE INDEX idx_users_username       ON users(username);
CREATE INDEX idx_users_email          ON users(email);
CREATE INDEX idx_users_status         ON users(status);
CREATE INDEX idx_users_full_name      ON users(full_name);                                       -- V19
CREATE INDEX idx_users_locked_until   ON users(locked_until) WHERE locked_until IS NOT NULL;      -- V2
CREATE UNIQUE INDEX idx_users_keycloak_id ON users(keycloak_id) WHERE keycloak_id IS NOT NULL;    -- V23

-- Indexes — user_roles
CREATE INDEX idx_user_roles_user_id   ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id   ON user_roles(role_id);

-- Indexes — addresses
CREATE INDEX idx_addresses_user_id    ON addresses(user_id);
CREATE INDEX idx_addresses_user_default ON addresses(user_id, is_default) WHERE is_default = TRUE; -- V11

-- Indexes — login_audit
CREATE INDEX idx_login_audit_user_id      ON login_audit(user_id);
CREATE INDEX idx_login_audit_username     ON login_audit(username);
CREATE INDEX idx_login_audit_email        ON login_audit(email);
CREATE INDEX idx_login_audit_created_at   ON login_audit(created_at DESC);
CREATE INDEX idx_login_audit_event_type   ON login_audit(event_type);
CREATE INDEX idx_login_audit_ip_address   ON login_audit(ip_address);
CREATE INDEX idx_login_audit_success      ON login_audit(success);
CREATE INDEX idx_login_audit_user_time    ON login_audit(user_id, created_at DESC);

-- Indexes — outbox_events
CREATE INDEX idx_outbox_events_status ON outbox_events(status, created_at) WHERE status = 'PENDING';

-- =============================================
-- Comments
-- =============================================
COMMENT ON COLUMN users.failed_login_attempts IS 'Number of consecutive failed login attempts';
COMMENT ON COLUMN users.locked_until          IS 'Account locked until this timestamp (NULL = not locked)';
COMMENT ON COLUMN users.last_failed_login_at  IS 'Timestamp of last failed login attempt';

COMMENT ON TABLE  login_audit                       IS 'Audit trail for authentication and security events';
COMMENT ON COLUMN login_audit.event_type            IS 'Type of event: LOGIN_SUCCESS, LOGIN_FAILED, LOGOUT, PASSWORD_RESET_REQUEST, PASSWORD_RESET_SUCCESS, ACCOUNT_LOCKED, ACCOUNT_UNLOCKED';
COMMENT ON COLUMN login_audit.ip_address            IS 'Client IP address (supports IPv4 and IPv6)';
COMMENT ON COLUMN login_audit.location              IS 'GeoIP location derived from IP address';
COMMENT ON COLUMN login_audit.device_fingerprint    IS 'Browser/device fingerprint for device recognition';
COMMENT ON COLUMN login_audit.metadata              IS 'JSON object for additional event-specific data';

COMMENT ON TABLE  addresses                IS 'User shipping/billing addresses with Vietnam-specific fields (district, ward)';
COMMENT ON COLUMN addresses.full_name      IS 'Full name of the recipient';
COMMENT ON COLUMN addresses.address_line1  IS 'Primary address line (street address, house number)';
COMMENT ON COLUMN addresses.address_line2  IS 'Secondary address line (apartment, suite, etc.) - optional';
COMMENT ON COLUMN addresses.city           IS 'City or province';
COMMENT ON COLUMN addresses.district       IS 'District within the city (Vietnam: Quan/Huyen)';
COMMENT ON COLUMN addresses.ward           IS 'Ward within the district (Vietnam: Phuong/Xa)';
COMMENT ON COLUMN addresses.postal_code    IS 'Postal/ZIP code - optional for Vietnam';
COMMENT ON COLUMN addresses.country        IS 'Country - defaults to Vietnam';

-- ==========================================================================
-- SEED DATA
-- ==========================================================================
-- Password hash = BCrypt("Demo@2026") — not used directly (Keycloak handles auth)
-- $2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS

-- ============================================================
-- V15: 8 original demo customers (ACTIVE)
-- ============================================================
INSERT INTO users (id, username, email, password, first_name, last_name, status, email_verified, created_at, version, is_deleted) VALUES
  ('10000000-0000-0000-0000-000000000001', 'nguyenvanan',   'an.nguyen@email.com',   '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'An',    'Nguyễn Văn',   'ACTIVE', true, '2025-11-15 08:00:00', 0, false),
  ('10000000-0000-0000-0000-000000000002', 'tranthiminh',   'binh.tran@email.com',   '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Bình',  'Trần Thị',     'ACTIVE', true, '2025-11-20 10:30:00', 0, false),
  ('10000000-0000-0000-0000-000000000003', 'lehoangcuong',  'cuong.le@email.com',    '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Cường', 'Lê Hoàng',     'ACTIVE', true, '2025-12-01 14:15:00', 0, false),
  ('10000000-0000-0000-0000-000000000004', 'phamthidung',   'dung.pham@email.com',   '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Dung',  'Phạm Thị',     'ACTIVE', true, '2025-12-05 09:45:00', 0, false),
  ('10000000-0000-0000-0000-000000000005', 'hoangminhduc',  'duc.hoang@email.com',   '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Đức',   'Hoàng Minh',   'ACTIVE', true, '2025-12-10 16:20:00', 0, false),
  ('10000000-0000-0000-0000-000000000006', 'vuthihoa',      'hoa.vu@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hoa',   'Vũ Thị',       'ACTIVE', true, '2025-12-15 11:00:00', 0, false),
  ('10000000-0000-0000-0000-000000000007', 'dangquochung',  'hung.dang@email.com',   '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hùng',  'Đặng Quốc',    'ACTIVE', true, '2025-12-20 07:30:00', 0, false),
  ('10000000-0000-0000-0000-000000000008', 'buithimai',     'mai.bui@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Mai',   'Bùi Thị',      'ACTIVE', true, '2026-01-02 13:10:00', 0, false);

-- Assign ROLE_USER to V15 demo users
INSERT INTO user_roles (id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), u.id, r.id, u.created_at
FROM users u
CROSS JOIN roles r
WHERE u.id IN (
    '10000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000005',
    '10000000-0000-0000-0000-000000000006',
    '10000000-0000-0000-0000-000000000007',
    '10000000-0000-0000-0000-000000000008'
)
AND r.name = 'ROLE_USER';

-- ============================================================
-- V17: 67 additional demo customers
-- ============================================================

-- ACTIVE users (42 new — total 50 with V15's 8)
INSERT INTO users (id, username, email, password, first_name, last_name, status, email_verified, last_login_at, nickname, date_of_birth, gender, created_at, version, is_deleted) VALUES
-- Dec 2025 batch (15 users)
('10000000-0000-0000-0000-000000000009', 'tranvankhanh',   'khanh.tran@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Khánh',  'Trần Văn',    'ACTIVE', true,  '2026-02-22 09:15:00', NULL, '1995-03-12', 'MALE',   '2025-12-02 08:30:00', 0, false),
('10000000-0000-0000-0000-000000000010', 'nguyenthilan',   'lan.nguyen@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Lan',    'Nguyễn Thị',  'ACTIVE', true,  '2026-02-21 14:30:00', NULL, '1998-07-25', 'FEMALE', '2025-12-03 10:00:00', 0, false),
('10000000-0000-0000-0000-000000000011', 'phanminhquan',   'quan.phan@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Quân',   'Phan Minh',   'ACTIVE', true,  '2026-02-20 16:45:00', NULL, '1992-01-08', 'MALE',   '2025-12-05 11:20:00', 0, false),
('10000000-0000-0000-0000-000000000012', 'vothiphuong',    'phuong.vo@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Phương', 'Võ Thị',      'ACTIVE', true,  '2026-02-19 08:20:00', NULL, '1997-11-30', 'FEMALE', '2025-12-06 09:15:00', 0, false),
('10000000-0000-0000-0000-000000000013', 'dinhvanphong',   'phong.dinh@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Phong',  'Đinh Văn',    'ACTIVE', true,  '2026-02-18 11:30:00', NULL, '1990-05-14', 'MALE',   '2025-12-08 14:00:00', 0, false),
('10000000-0000-0000-0000-000000000014', 'buithithao',     'thao.bui@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thảo',   'Bùi Thị',     'ACTIVE', true,  '2026-02-22 07:00:00', NULL, '1999-09-03', 'FEMALE', '2025-12-09 16:30:00', 0, false),
('10000000-0000-0000-0000-000000000015', 'hoangductuan',   'tuan.hoang@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Tuấn',   'Hoàng Đức',   'ACTIVE', true,  '2026-02-17 20:10:00', NULL, '1994-02-28', 'MALE',   '2025-12-10 08:45:00', 0, false),
('10000000-0000-0000-0000-000000000016', 'lethivan',       'van.le@email.com',         '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Vân',    'Lê Thị',      'ACTIVE', true,  '2026-02-16 15:20:00', NULL, '1996-06-17', 'FEMALE', '2025-12-12 10:15:00', 0, false),
('10000000-0000-0000-0000-000000000017', 'nguyenvantam',   'tam.nguyen2@email.com',    '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Tâm',    'Nguyễn Văn',  'ACTIVE', true,  '2026-02-21 10:00:00', NULL, '1993-10-22', 'MALE',   '2025-12-14 13:30:00', 0, false),
('10000000-0000-0000-0000-000000000018', 'tranthitrang',   'trang.tran@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Trang',  'Trần Thị',    'ACTIVE', true,  '2026-02-15 09:45:00', NULL, '2000-01-15', 'FEMALE', '2025-12-16 07:20:00', 0, false),
('10000000-0000-0000-0000-000000000019', 'phamducvinh',    'vinh.pham@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Vĩnh',   'Phạm Đức',    'ACTIVE', true,  '2026-02-14 18:30:00', NULL, '1991-08-05', 'MALE',   '2025-12-18 11:00:00', 0, false),
('10000000-0000-0000-0000-000000000020', 'dangthihue',     'hue.dang@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Huệ',    'Đặng Thị',    'ACTIVE', true,  '2026-02-22 12:00:00', NULL, '1997-04-10', 'FEMALE', '2025-12-19 15:45:00', 0, false),
('10000000-0000-0000-0000-000000000021', 'vuvanviet',      'viet.vu@email.com',        '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Việt',   'Vũ Văn',      'ACTIVE', true,  '2026-02-13 07:15:00', NULL, '1989-12-01', 'MALE',   '2025-12-21 09:30:00', 0, false),
('10000000-0000-0000-0000-000000000022', 'lethioanh',      'oanh.le@email.com',        '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Oanh',   'Lê Thị',      'ACTIVE', false, '2026-02-12 14:20:00', NULL, '2001-03-20', 'FEMALE', '2025-12-23 12:00:00', 0, false),
('10000000-0000-0000-0000-000000000023', 'nguyenminhanh',  'anh.nguyenminh@email.com', '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Anh',    'Nguyễn Minh', 'ACTIVE', true,  '2026-02-11 16:00:00', NULL, '1995-09-08', 'MALE',   '2025-12-25 08:00:00', 0, false),

-- Jan 2026 batch (15 users)
('10000000-0000-0000-0000-000000000024', 'phanvanhieu',    'hieu.phan@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hiếu',   'Phan Văn',    'ACTIVE', true,  '2026-02-20 08:00:00', NULL, '1993-07-14', 'MALE',   '2026-01-02 09:00:00', 0, false),
('10000000-0000-0000-0000-000000000025', 'tranthithuan',   'thuan.tran@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thuận',  'Trần Thị',    'ACTIVE', true,  '2026-02-19 10:30:00', NULL, '1998-02-18', 'FEMALE', '2026-01-04 11:15:00', 0, false),
('10000000-0000-0000-0000-000000000026', 'hoangvanson',    'son.hoang@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Sơn',    'Hoàng Văn',   'ACTIVE', true,  '2026-02-18 14:45:00', NULL, '1990-11-25', 'MALE',   '2026-01-06 13:30:00', 0, false),
('10000000-0000-0000-0000-000000000027', 'buithituyet',    'tuyet.bui@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Tuyết',  'Bùi Thị',     'ACTIVE', false, '2026-02-17 07:20:00', NULL, '2000-05-30', 'FEMALE', '2026-01-08 08:45:00', 0, false),
('10000000-0000-0000-0000-000000000028', 'levanquang',     'quang.le@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Quang',  'Lê Văn',      'ACTIVE', true,  '2026-02-22 11:00:00', NULL, '1994-08-12', 'MALE',   '2026-01-10 10:00:00', 0, false),
('10000000-0000-0000-0000-000000000029', 'nguyenthihanh',  'hanh.nguyen@email.com',    '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hạnh',   'Nguyễn Thị',  'ACTIVE', true,  '2026-02-16 13:15:00', NULL, '1996-12-03', 'FEMALE', '2026-01-12 15:20:00', 0, false),
('10000000-0000-0000-0000-000000000030', 'dinhducnhat',    'nhat.dinh@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Nhật',   'Đinh Đức',    'ACTIVE', true,  '2026-02-15 17:30:00', NULL, '1992-04-07', 'MALE',   '2026-01-14 09:10:00', 0, false),
('10000000-0000-0000-0000-000000000031', 'vothimy',        'my.vo@email.com',          '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Mỹ',     'Võ Thị',      'ACTIVE', true,  '2026-02-14 08:45:00', NULL, '1999-01-20', 'FEMALE', '2026-01-16 11:30:00', 0, false),
('10000000-0000-0000-0000-000000000032', 'phamvandai',     'dai.pham@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Đại',    'Phạm Văn',    'ACTIVE', true,  '2026-02-13 19:20:00', NULL, '1991-06-15', 'MALE',   '2026-01-18 14:00:00', 0, false),
('10000000-0000-0000-0000-000000000033', 'dangthilinh',    'linh.dang@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Linh',   'Đặng Thị',    'ACTIVE', true,  '2026-02-12 10:30:00', NULL, '1997-10-28', 'FEMALE', '2026-01-20 08:20:00', 0, false),
('10000000-0000-0000-0000-000000000034', 'tranductrung',   'trung.tran@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Trung',  'Trần Đức',    'ACTIVE', false, '2026-02-11 15:00:00', NULL, '1988-03-22', 'MALE',   '2026-01-22 12:45:00', 0, false),
('10000000-0000-0000-0000-000000000035', 'nguyenthinga',   'nga.nguyen@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Nga',    'Nguyễn Thị',  'ACTIVE', true,  '2026-02-22 06:30:00', NULL, '2001-08-14', 'FEMALE', '2026-01-24 16:15:00', 0, false),
('10000000-0000-0000-0000-000000000036', 'hoangvanthai',   'thai.hoang@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thái',   'Hoàng Văn',   'ACTIVE', true,  '2026-02-10 08:15:00', NULL, '1995-05-09', 'MALE',   '2026-01-26 09:30:00', 0, false),
('10000000-0000-0000-0000-000000000037', 'lethidiem',      'diem.le@email.com',        '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Diễm',   'Lê Thị',      'ACTIVE', true,  NULL,                  NULL, '1998-12-01', 'FEMALE', '2026-01-28 13:00:00', 0, false),
('10000000-0000-0000-0000-000000000038', 'vuducloc',       'loc.vu@email.com',         '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Lộc',    'Vũ Đức',      'ACTIVE', true,  '2026-02-09 20:00:00', NULL, '1993-02-14', 'MALE',   '2026-01-30 07:45:00', 0, false),

-- Feb 2026 batch (12 users)
('10000000-0000-0000-0000-000000000039', 'buivannghia',    'nghia.bui@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Nghĩa',  'Bùi Văn',     'ACTIVE', true,  '2026-02-22 13:30:00', NULL, '1990-09-17', 'MALE',   '2026-02-01 10:00:00', 0, false),
('10000000-0000-0000-0000-000000000040', 'phanThicuc',     'cuc.phan@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Cúc',    'Phan Thị',    'ACTIVE', true,  '2026-02-21 09:00:00', NULL, '1996-04-25', 'FEMALE', '2026-02-03 14:20:00', 0, false),
('10000000-0000-0000-0000-000000000041', 'nguyenvanlam',   'lam.nguyen@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Lâm',    'Nguyễn Văn',  'ACTIVE', true,  '2026-02-20 16:45:00', NULL, '1994-11-08', 'MALE',   '2026-02-05 08:30:00', 0, false),
('10000000-0000-0000-0000-000000000042', 'tranthikim',     'kim.tran@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Kim',    'Trần Thị',    'ACTIVE', false, '2026-02-19 11:15:00', NULL, '2002-01-30', 'FEMALE', '2026-02-07 12:00:00', 0, false),
('10000000-0000-0000-0000-000000000043', 'dinhvanthanh',   'thanh.dinh@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thành',  'Đinh Văn',    'ACTIVE', true,  '2026-02-18 14:00:00', NULL, '1991-07-22', 'MALE',   '2026-02-09 09:45:00', 0, false),
('10000000-0000-0000-0000-000000000044', 'lethingoc',      'ngoc.le@email.com',        '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Ngọc',   'Lê Thị',      'ACTIVE', true,  '2026-02-22 08:00:00', NULL, '1999-03-16', 'FEMALE', '2026-02-11 15:30:00', 0, false),
('10000000-0000-0000-0000-000000000045', 'hoangducbao',    'bao.hoang@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Bảo',    'Hoàng Đức',   'ACTIVE', true,  '2026-02-21 17:20:00', NULL, '1995-10-04', 'MALE',   '2026-02-13 10:15:00', 0, false),
-- "This week" users
('10000000-0000-0000-0000-000000000046', 'vothithuy',      'thuy.vo@email.com',        '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thúy',   'Võ Thị',      'ACTIVE', true,  '2026-02-22 10:00:00', NULL, '1997-06-12', 'FEMALE', '2026-02-17 08:00:00', 0, false),
('10000000-0000-0000-0000-000000000047', 'phamvankien',    'kien.pham@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Kiên',   'Phạm Văn',    'ACTIVE', true,  '2026-02-22 15:30:00', NULL, '1992-08-20', 'MALE',   '2026-02-19 11:00:00', 0, false),
-- "Today" users
('10000000-0000-0000-0000-000000000048', 'dangthiyen',     'yen.dang@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Yến',    'Đặng Thị',    'ACTIVE', false, NULL,                  NULL, '2000-11-05', 'FEMALE', '2026-02-23 07:30:00', 0, false),
('10000000-0000-0000-0000-000000000049', 'tranvandat',     'dat.tran@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Đạt',    'Trần Văn',    'ACTIVE', true,  NULL,                  NULL, '1994-05-18', 'MALE',   '2026-02-23 09:15:00', 0, false),
('10000000-0000-0000-0000-000000000050', 'nguyenthiha',    'ha.nguyen2@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hà',     'Nguyễn Thị',  'ACTIVE', true,  NULL,                  NULL, '1998-09-27', 'FEMALE', '2026-02-23 10:00:00', 0, false);

-- PENDING users (10)
INSERT INTO users (id, username, email, password, first_name, last_name, status, email_verified, last_login_at, nickname, date_of_birth, gender, created_at, version, is_deleted) VALUES
('10000000-0000-0000-0000-000000000051', 'levantrieu',     'trieu.le@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Triệu',  'Lê Văn',      'PENDING', false, NULL, NULL, '1996-03-10', 'MALE',   '2026-02-15 08:00:00', 0, false),
('10000000-0000-0000-0000-000000000052', 'vuThihuong',     'huong.vu@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hương',  'Vũ Thị',      'PENDING', false, NULL, NULL, '1999-07-22', 'FEMALE', '2026-02-16 10:30:00', 0, false),
('10000000-0000-0000-0000-000000000053', 'phamvantien',    'tien.pham@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Tiến',   'Phạm Văn',    'PENDING', false, NULL, NULL, '1993-01-05', 'MALE',   '2026-02-17 14:00:00', 0, false),
('10000000-0000-0000-0000-000000000054', 'nguyenthihong',  'hong.nguyen@email.com',    '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hồng',   'Nguyễn Thị',  'PENDING', false, NULL, NULL, '2001-11-15', 'FEMALE', '2026-02-18 09:20:00', 0, false),
('10000000-0000-0000-0000-000000000055', 'hoangvankhoi',   'khoi.hoang@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Khôi',   'Hoàng Văn',   'PENDING', false, NULL, NULL, '1990-06-28', 'MALE',   '2026-02-19 11:45:00', 0, false),
('10000000-0000-0000-0000-000000000056', 'buithiduyen',    'duyen.bui@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Duyên',  'Bùi Thị',     'PENDING', false, NULL, NULL, '1997-09-03', 'FEMALE', '2026-02-20 08:30:00', 0, false),
('10000000-0000-0000-0000-000000000057', 'tranvanphu',     'phu.tran@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Phú',    'Trần Văn',    'PENDING', false, NULL, NULL, '1994-12-20', 'MALE',   '2026-02-21 13:15:00', 0, false),
('10000000-0000-0000-0000-000000000058', 'dinhthithu',     'thu.dinh@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thu',    'Đinh Thị',    'PENDING', false, NULL, NULL, '2000-02-14', 'FEMALE', '2026-02-22 07:00:00', 0, false),
('10000000-0000-0000-0000-000000000059', 'lequocdung',     'dung.le@email.com',        '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Dũng',   'Lê Quốc',     'PENDING', false, NULL, NULL, '1995-08-30', 'MALE',   '2026-02-23 08:00:00', 0, false),
('10000000-0000-0000-0000-000000000060', 'vothithanh',     'thanh.vo@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thanh',  'Võ Thị',      'PENDING', false, NULL, NULL, '1998-04-12', 'FEMALE', '2026-02-23 08:45:00', 0, false);

-- SUSPENDED users (8)
INSERT INTO users (id, username, email, password, first_name, last_name, status, email_verified, last_login_at, failed_login_attempts, locked_until, nickname, date_of_birth, gender, created_at, version, is_deleted) VALUES
('10000000-0000-0000-0000-000000000061', 'nguyenvangiang',  'giang.nguyen@email.com',  '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Giang',  'Nguyễn Văn',  'SUSPENDED', true,  '2026-01-15 10:00:00', 5, '2026-03-01 00:00:00', NULL, '1992-05-17', 'MALE',   '2025-12-01 08:00:00', 0, false),
('10000000-0000-0000-0000-000000000062', 'phamthixuan',     'xuan.pham@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Xuân',   'Phạm Thị',    'SUSPENDED', true,  '2026-01-20 14:30:00', 3, '2026-02-28 00:00:00', NULL, '1997-01-08', 'FEMALE', '2025-12-05 10:15:00', 0, false),
('10000000-0000-0000-0000-000000000063', 'tranduchai',      'hai.tran@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hải',    'Trần Đức',    'SUSPENDED', true,  '2026-02-01 09:00:00', 5, '2026-03-15 00:00:00', NULL, '1989-10-23', 'MALE',   '2025-12-10 12:00:00', 0, false),
('10000000-0000-0000-0000-000000000064', 'lethithanh',      'thanh.le@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thanh',  'Lê Thị',      'SUSPENDED', true,  '2026-01-10 16:45:00', 4, '2026-02-25 00:00:00', NULL, '1996-06-30', 'FEMALE', '2025-12-15 09:30:00', 0, false),
('10000000-0000-0000-0000-000000000065', 'hoangvanlong',    'long.hoang@email.com',    '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Long',   'Hoàng Văn',   'SUSPENDED', true,  '2026-02-05 11:20:00', 5, '2026-03-05 00:00:00', NULL, '1993-03-14', 'MALE',   '2025-12-20 14:00:00', 0, false),
('10000000-0000-0000-0000-000000000066', 'vuThithom',       'thom.vu@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thơm',   'Vũ Thị',      'SUSPENDED', false, '2026-01-25 08:30:00', 3, '2026-02-26 00:00:00', NULL, '2000-08-19', 'FEMALE', '2025-12-25 11:45:00', 0, false),
('10000000-0000-0000-0000-000000000067', 'dangvannam',      'nam.dang@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Nam',    'Đặng Văn',    'SUSPENDED', true,  '2026-02-10 15:00:00', 5, '2026-03-10 00:00:00', NULL, '1991-12-02', 'MALE',   '2026-01-05 08:20:00', 0, false),
('10000000-0000-0000-0000-000000000068', 'buithisao',       'sao.bui@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Sao',    'Bùi Thị',     'SUSPENDED', true,  '2026-01-30 13:15:00', 4, '2026-03-01 00:00:00', NULL, '1998-04-25', 'FEMALE', '2026-01-10 10:30:00', 0, false);

-- DEACTIVATED users (7)
INSERT INTO users (id, username, email, password, first_name, last_name, status, email_verified, last_login_at, nickname, date_of_birth, gender, created_at, version, is_deleted) VALUES
('10000000-0000-0000-0000-000000000069', 'phanvantruong',  'truong.phan@email.com',    '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Trường', 'Phan Văn',    'DEACTIVATED', true,  '2025-12-20 10:00:00', NULL, '1990-07-11', 'MALE',   '2025-11-01 08:00:00', 0, false),
('10000000-0000-0000-0000-000000000070', 'nguyenthithu',   'thu.nguyen@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Thư',    'Nguyễn Thị',  'DEACTIVATED', true,  '2026-01-05 14:30:00', NULL, '1995-02-28', 'FEMALE', '2025-11-10 10:15:00', 0, false),
('10000000-0000-0000-0000-000000000071', 'levanhoang',     'hoang.le@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Hoàng',  'Lê Văn',      'DEACTIVATED', true,  '2025-12-01 09:00:00', NULL, '1988-09-15', 'MALE',   '2025-11-15 12:30:00', 0, false),
('10000000-0000-0000-0000-000000000072', 'tranthidao',     'dao.tran@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Đào',    'Trần Thị',    'DEACTIVATED', true,  '2025-11-25 16:45:00', NULL, '1999-12-05', 'FEMALE', '2025-11-20 09:45:00', 0, false),
('10000000-0000-0000-0000-000000000073', 'hoangducquoc',   'quoc.hoang@email.com',     '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Quốc',   'Hoàng Đức',   'DEACTIVATED', false, '2025-12-10 11:20:00', NULL, '1993-04-18', 'MALE',   '2025-11-25 14:00:00', 0, false),
('10000000-0000-0000-0000-000000000074', 'vuThisuong',     'suong.vu@email.com',       '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Sương',  'Vũ Thị',      'DEACTIVATED', true,  '2025-12-15 08:30:00', NULL, '1997-06-22', 'FEMALE', '2025-12-01 11:00:00', 0, false),
('10000000-0000-0000-0000-000000000075', 'dinhvankhoa',    'khoa.dinh@email.com',      '$2a$10$rS5Gk4bFE3KvEoc9XXkSiOThVn1A3/t1geXMxF3kEz6GK3YVg3JXS', 'Khoa',   'Đinh Văn',    'DEACTIVATED', true,  '2026-01-15 15:00:00', NULL, '1991-10-30', 'MALE',   '2025-12-05 08:20:00', 0, false);

-- ============================================================
-- Assign ROLE_USER to all 67 bulk customers (IDs 9-75)
-- ============================================================
INSERT INTO user_roles (id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), u.id, r.id, u.created_at
FROM users u
CROSS JOIN roles r
WHERE u.id IN (
    '10000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000010',
    '10000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000012',
    '10000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000014',
    '10000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000016',
    '10000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000018',
    '10000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000020',
    '10000000-0000-0000-0000-000000000021', '10000000-0000-0000-0000-000000000022',
    '10000000-0000-0000-0000-000000000023', '10000000-0000-0000-0000-000000000024',
    '10000000-0000-0000-0000-000000000025', '10000000-0000-0000-0000-000000000026',
    '10000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000028',
    '10000000-0000-0000-0000-000000000029', '10000000-0000-0000-0000-000000000030',
    '10000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000032',
    '10000000-0000-0000-0000-000000000033', '10000000-0000-0000-0000-000000000034',
    '10000000-0000-0000-0000-000000000035', '10000000-0000-0000-0000-000000000036',
    '10000000-0000-0000-0000-000000000037', '10000000-0000-0000-0000-000000000038',
    '10000000-0000-0000-0000-000000000039', '10000000-0000-0000-0000-000000000040',
    '10000000-0000-0000-0000-000000000041', '10000000-0000-0000-0000-000000000042',
    '10000000-0000-0000-0000-000000000043', '10000000-0000-0000-0000-000000000044',
    '10000000-0000-0000-0000-000000000045', '10000000-0000-0000-0000-000000000046',
    '10000000-0000-0000-0000-000000000047', '10000000-0000-0000-0000-000000000048',
    '10000000-0000-0000-0000-000000000049', '10000000-0000-0000-0000-000000000050',
    '10000000-0000-0000-0000-000000000051', '10000000-0000-0000-0000-000000000052',
    '10000000-0000-0000-0000-000000000053', '10000000-0000-0000-0000-000000000054',
    '10000000-0000-0000-0000-000000000055', '10000000-0000-0000-0000-000000000056',
    '10000000-0000-0000-0000-000000000057', '10000000-0000-0000-0000-000000000058',
    '10000000-0000-0000-0000-000000000059', '10000000-0000-0000-0000-000000000060',
    '10000000-0000-0000-0000-000000000061', '10000000-0000-0000-0000-000000000062',
    '10000000-0000-0000-0000-000000000063', '10000000-0000-0000-0000-000000000064',
    '10000000-0000-0000-0000-000000000065', '10000000-0000-0000-0000-000000000066',
    '10000000-0000-0000-0000-000000000067', '10000000-0000-0000-0000-000000000068',
    '10000000-0000-0000-0000-000000000069', '10000000-0000-0000-0000-000000000070',
    '10000000-0000-0000-0000-000000000071', '10000000-0000-0000-0000-000000000072',
    '10000000-0000-0000-0000-000000000073', '10000000-0000-0000-0000-000000000074',
    '10000000-0000-0000-0000-000000000075'
)
AND r.name = 'ROLE_USER';

-- ============================================================
-- Assign ROLE_ADMIN to 6 users (both ROLE_USER and ROLE_ADMIN)
-- Khánh (#9), Quân (#11), Thảo (#14), Quang (#28), Lộc (#38), Nghĩa (#39)
-- ============================================================
INSERT INTO user_roles (id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), u.id, r.id, u.created_at
FROM users u
CROSS JOIN roles r
WHERE u.id IN (
    '10000000-0000-0000-0000-000000000009',
    '10000000-0000-0000-0000-000000000011',
    '10000000-0000-0000-0000-000000000014',
    '10000000-0000-0000-0000-000000000028',
    '10000000-0000-0000-0000-000000000038',
    '10000000-0000-0000-0000-000000000039'
)
AND r.name = 'ROLE_ADMIN';
