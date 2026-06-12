#!/bin/bash
# PostgreSQL init script for order-related databases
# This script creates both orderdb and paymentdb on the same PostgreSQL instance

set -e

echo "Creating additional databases..."

# Create paymentdb and user
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    -- Create payment database
    CREATE DATABASE paymentdb;

    -- Create payment_service user
    CREATE USER payment_service WITH PASSWORD '${POSTGRES_PAYMENT_PASSWORD:-payment_password}';

    -- Grant privileges
    GRANT ALL PRIVILEGES ON DATABASE paymentdb TO payment_service;
EOSQL

# Connect to paymentdb and grant schema privileges
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "paymentdb" <<-EOSQL
    -- Grant schema privileges (required for PostgreSQL 15+)
    GRANT ALL ON SCHEMA public TO payment_service;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO payment_service;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO payment_service;
EOSQL

echo "Databases created successfully!"
