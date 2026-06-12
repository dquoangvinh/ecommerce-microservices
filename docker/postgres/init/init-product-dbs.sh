#!/bin/bash
# PostgreSQL init script for product-related databases
# This script creates both productdb and inventorydb on the same PostgreSQL instance

set -e

echo "Creating additional databases..."

# Create inventorydb and user
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    -- Create inventory database
    CREATE DATABASE inventorydb;

    -- Create inventory_service user
    CREATE USER inventory_service WITH PASSWORD '${POSTGRES_INVENTORY_PASSWORD:-inventory_password}';

    -- Grant privileges
    GRANT ALL PRIVILEGES ON DATABASE inventorydb TO inventory_service;
EOSQL

# Connect to inventorydb and grant schema privileges
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "inventorydb" <<-EOSQL
    -- Grant schema privileges (required for PostgreSQL 15+)
    GRANT ALL ON SCHEMA public TO inventory_service;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO inventory_service;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO inventory_service;
EOSQL

echo "Databases created successfully!"
