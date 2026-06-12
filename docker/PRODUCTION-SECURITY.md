# Production Security Configuration Guide

> This guide documents how to enable security features for production deployment.

---

## 1. Elasticsearch Security

### Enable X-Pack Security

1. Update `.env` file:
```env
ELASTICSEARCH_SECURITY_ENABLED=true
ELASTICSEARCH_USERNAME=elastic
ELASTICSEARCH_PASSWORD=your-strong-password-here
```

2. The `docker-compose.yml` already supports this via environment variables.

3. For search-service, ensure the application uses the credentials:
```yaml
# application-docker.yml
spring:
  elasticsearch:
    uris: ${ELASTICSEARCH_URI:http://elasticsearch:9200}
    username: ${ELASTICSEARCH_USERNAME:elastic}
    password: ${ELASTICSEARCH_PASSWORD:}
```

### Enable Transport SSL (Optional for internal networks)

For production clusters, add to elasticsearch service:
```yaml
environment:
  - xpack.security.transport.ssl.enabled=true
  - xpack.security.transport.ssl.verification_mode=certificate
  - xpack.security.transport.ssl.keystore.path=/usr/share/elasticsearch/config/certs/elastic-certificates.p12
  - xpack.security.transport.ssl.truststore.path=/usr/share/elasticsearch/config/certs/elastic-certificates.p12
```

---

## 2. Keycloak Hostname Strict Mode

Already configured via environment variables:

```env
# Set your production domain
KEYCLOAK_HOSTNAME=auth.yourdomain.com
```

When `KEYCLOAK_HOSTNAME` is set, `KC_HOSTNAME_STRICT` automatically becomes `true`.

### Production Keycloak Checklist:
- [ ] Set `KEYCLOAK_HOSTNAME` to your domain
- [ ] Configure TLS/HTTPS via reverse proxy (nginx, traefik)
- [ ] Change admin credentials
- [ ] Disable realm creation in admin console

---

## 3. Redis Security

### Enable Password Authentication

1. Update `.env`:
```env
REDIS_PASSWORD=your-strong-redis-password
```

2. The `docker-compose.yml` automatically applies password when set.

3. Update services using Redis (cart-service, product-service, inventory-service):
```yaml
spring:
  data:
    redis:
      password: ${REDIS_PASSWORD:}
```

---

## 4. HashiCorp Vault Production Mode

### Current State (Development)
The current configuration runs Vault in dev mode which is NOT suitable for production:
- Secrets stored in memory
- Auto-unsealed
- No TLS

### Production Configuration

1. Create `vault/config/vault-prod.hcl`:
```hcl
storage "file" {
  path = "/vault/data"
}

listener "tcp" {
  address     = "0.0.0.0:8200"
  tls_disable = 0
  tls_cert_file = "/vault/config/tls/vault.crt"
  tls_key_file  = "/vault/config/tls/vault.key"
}

api_addr = "https://vault:8200"
cluster_addr = "https://vault:8201"

ui = true
disable_mlock = true
```

2. Update docker-compose for production:
```yaml
vault:
  image: hashicorp/vault:1.21
  container_name: ecommerce-vault
  cap_add:
    - IPC_LOCK
  environment:
    VAULT_ADDR: https://127.0.0.1:8200
  ports:
    - "8200:8200"
  volumes:
    - ./vault/config:/vault/config:ro
    - ./vault/policies:/vault/policies:ro
    - vault-data:/vault/data
    - ./vault/tls:/vault/config/tls:ro
  command: server -config=/vault/config/vault-prod.hcl
```

3. Initialize and unseal:
```bash
# Initialize Vault (save keys securely!)
docker exec -it ecommerce-vault vault operator init

# Unseal (requires 3 of 5 keys by default)
docker exec -it ecommerce-vault vault operator unseal <key1>
docker exec -it ecommerce-vault vault operator unseal <key2>
docker exec -it ecommerce-vault vault operator unseal <key3>
```

---

## 5. Vault Integration with Spring Boot Services

### Add Dependency

```xml
<dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-starter-vault-config</artifactId>
</dependency>
```

### Create bootstrap.yml

```yaml
spring:
  application:
    name: user-service
  cloud:
    vault:
      enabled: true
      uri: ${VAULT_URI:http://vault:8200}
      token: ${VAULT_TOKEN}
      kv:
        enabled: true
        backend: secret
        default-context: ${spring.application.name}
```

### Store Secrets in Vault

```bash
# Login with root token
vault login <root-token>

# Enable KV secrets engine
vault secrets enable -path=secret kv-v2

# Store service secrets
vault kv put secret/user-service \
    spring.datasource.password=<db-password> \
    spring.security.oauth2.client.registration.keycloak.client-secret=<secret>
```

---

## 6. MongoDB Security

Already configured via environment variables:
```env
MONGODB_ROOT_USERNAME=admin
MONGODB_ROOT_PASSWORD=your-strong-password
```

### Production Recommendations:
- Create application-specific users (not root)
- Enable authentication for replica sets
- Configure TLS for client connections

---

## 7. PostgreSQL Security

Each database already uses separate credentials:
```env
POSTGRES_USER_PASSWORD=your-strong-password
POSTGRES_PRODUCT_PASSWORD=your-strong-password
POSTGRES_ORDER_PASSWORD=your-strong-password
POSTGRES_PAYMENT_PASSWORD=your-strong-password
POSTGRES_INVENTORY_PASSWORD=your-strong-password
```

### Production Recommendations:
- Use SSL connections (`sslmode=require`)
- Configure pg_hba.conf for IP restrictions
- Enable connection pooling (PgBouncer)

---

## 8. Secret Generation Commands

Generate secure random passwords:

```bash
# For general secrets (32 characters)
openssl rand -base64 32

# For NextAuth secret
openssl rand -base64 32

# For API tokens
openssl rand -hex 32

# For database passwords (no special chars)
openssl rand -base64 24 | tr -dc 'a-zA-Z0-9'
```

---

## 9. Pre-Production Checklist

### Credentials
- [ ] All passwords changed from defaults
- [ ] All passwords at least 32 characters
- [ ] .env file NOT committed to Git
- [ ] Secrets rotated regularly

### Network Security
- [ ] TLS enabled on all public endpoints
- [ ] Internal services use private network
- [ ] Firewall configured (only expose necessary ports)
- [ ] Rate limiting enabled on API Gateway

### Access Control
- [ ] Keycloak admin password changed
- [ ] Grafana admin password changed
- [ ] Vault properly sealed and access controlled
- [ ] Database users have minimal required permissions

### Monitoring
- [ ] Security events logged
- [ ] Failed login attempts monitored
- [ ] Anomaly detection enabled

---

## 10. Quick Start: Minimal Production Security

For a quick production deployment, at minimum:

1. Copy `.env.example` to `.env`
2. Change ALL passwords using `openssl rand -base64 32`
3. Set `KEYCLOAK_HOSTNAME` to your domain
4. Set `ELASTICSEARCH_SECURITY_ENABLED=true`
5. Set `REDIS_PASSWORD` to a secure value
6. Generate `NEXTAUTH_SECRET` with `openssl rand -base64 32`

```bash
# Quick password generation
echo "POSTGRES_USER_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "POSTGRES_PRODUCT_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "POSTGRES_ORDER_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "POSTGRES_PAYMENT_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "POSTGRES_INVENTORY_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "KEYCLOAK_DB_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "KEYCLOAK_ADMIN_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "MONGODB_ROOT_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "REDIS_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "ELASTICSEARCH_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "GRAFANA_ADMIN_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9')"
echo "VAULT_DEV_ROOT_TOKEN=$(openssl rand -hex 32)"
echo "NEXTAUTH_SECRET=$(openssl rand -base64 32)"
```
