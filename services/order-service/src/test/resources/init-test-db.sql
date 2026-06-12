-- init-test-db.sql
-- Initialize test database with required sequences
-- This script runs when PostgreSQL container starts (before Hibernate creates tables)

-- Create sequence for order number generation
CREATE SEQUENCE IF NOT EXISTS order_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 100;

-- Add comment for documentation
COMMENT ON SEQUENCE order_number_seq IS 'Sequence for generating unique order numbers';
