-- ============================================================
-- Payment Service — Consolidated Schema
-- ============================================================

-- -----------------------------------------------------------
-- 1. payments
-- -----------------------------------------------------------
CREATE TABLE payments (
    id                      UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID            NOT NULL,
    user_id                 UUID            NOT NULL,
    amount                  DECIMAL(12, 2)  NOT NULL,
    currency                VARCHAR(3)      DEFAULT 'VND',
    method                  VARCHAR(30)     NOT NULL,
    status                  VARCHAR(30)     NOT NULL DEFAULT 'PENDING',
    transaction_id          VARCHAR(100),
    gateway_response        VARCHAR(1000),
    paid_at                 TIMESTAMP WITH TIME ZONE,
    provider_transaction_id VARCHAR(100),
    payment_url             VARCHAR(1000),
    qr_code_url             VARCHAR(500),
    bank_code               VARCHAR(20),
    client_ip               VARCHAR(50),
    expired_at              TIMESTAMP WITH TIME ZONE,
    callback_data           VARCHAR(2000),
    created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by              VARCHAR(100),
    updated_by              VARCHAR(100),
    version                 BIGINT          DEFAULT 0,
    is_deleted              BOOLEAN         NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_payments_order_id       ON payments(order_id);
CREATE INDEX idx_payments_user_id        ON payments(user_id);
CREATE INDEX idx_payments_status         ON payments(status);
CREATE INDEX idx_payments_transaction_id ON payments(transaction_id);

-- -----------------------------------------------------------
-- 2. refunds
-- -----------------------------------------------------------
CREATE TABLE refunds (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id          UUID            NOT NULL REFERENCES payments(id),
    order_id            UUID            NOT NULL,
    amount              DECIMAL(12, 2)  NOT NULL,
    reason              VARCHAR(500),
    status              VARCHAR(30)     NOT NULL DEFAULT 'PENDING',
    refund_type         VARCHAR(30)     NOT NULL DEFAULT 'FULL',
    provider_refund_id  VARCHAR(100),
    initiated_by        VARCHAR(100),
    processed_at        TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by          VARCHAR(255),
    updated_by          VARCHAR(255),
    version             BIGINT          DEFAULT 0,
    is_deleted          BOOLEAN         NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_refunds_payment_id ON refunds(payment_id);
CREATE INDEX idx_refunds_order_id   ON refunds(order_id);
CREATE INDEX idx_refunds_status     ON refunds(status);

-- -----------------------------------------------------------
-- 3. outbox_events (Transactional Outbox pattern)
-- -----------------------------------------------------------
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
