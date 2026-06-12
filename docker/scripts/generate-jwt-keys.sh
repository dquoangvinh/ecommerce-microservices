#!/bin/bash
# ============================================
# JWT RSA Key Generator for E-Commerce
# ============================================
# This script generates RSA 2048-bit keys for JWT signing
# and appends them to the .env file.
#
# Usage: ./generate-jwt-keys.sh
# ============================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOCKER_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$DOCKER_DIR/.env"

echo "==================================="
echo "JWT RSA Key Generator"
echo "==================================="

# Check if .env exists
if [ ! -f "$ENV_FILE" ]; then
    echo "ERROR: .env file not found at $ENV_FILE"
    echo "Please copy .env.example to .env first:"
    echo "  cp $DOCKER_DIR/.env.example $DOCKER_DIR/.env"
    exit 1
fi

# Check if keys already exist
if grep -q "^JWT_PRIVATE_KEY=-----BEGIN" "$ENV_FILE" 2>/dev/null; then
    echo "WARNING: JWT keys already exist in .env"
    read -p "Do you want to regenerate? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Aborted."
        exit 0
    fi
    # Remove existing keys
    sed -i '/^JWT_PRIVATE_KEY=/d' "$ENV_FILE"
    sed -i '/^JWT_PUBLIC_KEY=/d' "$ENV_FILE"
fi

# Generate keys in temp directory
TEMP_DIR=$(mktemp -d)
PRIVATE_KEY_FILE="$TEMP_DIR/jwt-private.pem"
PUBLIC_KEY_FILE="$TEMP_DIR/jwt-public.pem"

echo "Generating RSA 2048-bit key pair..."
openssl genpkey -algorithm RSA -out "$PRIVATE_KEY_FILE" -pkeyopt rsa_keygen_bits:2048 2>/dev/null
openssl rsa -pubout -in "$PRIVATE_KEY_FILE" -out "$PUBLIC_KEY_FILE" 2>/dev/null

# Read keys
PRIVATE_KEY=$(cat "$PRIVATE_KEY_FILE")
PUBLIC_KEY=$(cat "$PUBLIC_KEY_FILE")

# Cleanup temp files
rm -rf "$TEMP_DIR"

# Escape for .env (replace newlines with literal \n)
PRIVATE_KEY_ESCAPED=$(echo "$PRIVATE_KEY" | awk '{printf "%s\\n", $0}' | sed 's/\\n$//')
PUBLIC_KEY_ESCAPED=$(echo "$PUBLIC_KEY" | awk '{printf "%s\\n", $0}' | sed 's/\\n$//')

# Append to .env
echo "" >> "$ENV_FILE"
echo "# JWT RSA Keys (Auto-generated on $(date +%Y-%m-%d))" >> "$ENV_FILE"
echo "JWT_PRIVATE_KEY=\"$PRIVATE_KEY_ESCAPED\"" >> "$ENV_FILE"
echo "JWT_PUBLIC_KEY=\"$PUBLIC_KEY_ESCAPED\"" >> "$ENV_FILE"

echo ""
echo "SUCCESS! JWT keys have been added to .env"
echo ""
echo "Key details:"
echo "  - Algorithm: RSA"
echo "  - Key size: 2048 bits"
echo "  - Format: PKCS#8 (private), X.509 (public)"
echo ""
echo "You can now start the services:"
echo "  docker compose -f docker-compose.yml -f docker-compose.services.yml up -d"
echo ""
