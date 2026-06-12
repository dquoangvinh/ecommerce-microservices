-- ============================================
-- Initialize all databases for local development
-- Single PostgreSQL instance with multiple databases
-- ============================================

-- User Service Database
CREATE DATABASE userdb;

-- Product Service Database
CREATE DATABASE productdb;

-- Inventory Service Database
CREATE DATABASE inventorydb;

-- Order Service Database
CREATE DATABASE orderdb;

-- Payment Service Database
CREATE DATABASE paymentdb;

-- Keycloak Database
CREATE DATABASE keycloak;

-- Recommendation Service Database
CREATE DATABASE recommendation_db;

-- Grant all privileges to postgres user
GRANT ALL PRIVILEGES ON DATABASE userdb TO postgres;
GRANT ALL PRIVILEGES ON DATABASE productdb TO postgres;
GRANT ALL PRIVILEGES ON DATABASE inventorydb TO postgres;
GRANT ALL PRIVILEGES ON DATABASE orderdb TO postgres;
GRANT ALL PRIVILEGES ON DATABASE paymentdb TO postgres;
GRANT ALL PRIVILEGES ON DATABASE keycloak TO postgres;
GRANT ALL PRIVILEGES ON DATABASE recommendation_db TO postgres;
