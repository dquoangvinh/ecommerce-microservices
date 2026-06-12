-- ============================================
-- Initialize all databases (database-per-service pattern)
-- Runs once when PostgreSQL data volume is empty.
-- Tables are created by Flyway migrations in each service.
-- ============================================

-- Business Service Databases
CREATE DATABASE userdb;
CREATE DATABASE productdb;
CREATE DATABASE inventorydb;
CREATE DATABASE orderdb;
CREATE DATABASE paymentdb;

-- AI / Recommendation Service Database
CREATE DATABASE recommendation_db;

-- Keycloak (Identity Provider)
CREATE DATABASE keycloak;
