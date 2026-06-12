# E-Commerce Microservices - Docker Infrastructure

This directory contains Docker configurations for the local development environment.

## Quick Start

```bash
# Start all services
docker compose up -d

# Start specific services
docker compose up -d keycloak redis kafka

# View logs
docker compose logs -f [service-name]

# Stop all services
docker compose down

# Clean up (remove volumes)
docker compose down -v
```

## Application Services (Backend + Frontend)

The application services (microservices and frontend) are defined in `docker-compose.services.yml`.

### Prerequisites

Start infrastructure services first:
```bash
docker compose up -d
```

Wait for all infrastructure services to be healthy before starting application services.

### Build Images

```bash
# Build all application images
docker compose -f docker-compose.services.yml build

# Build specific service
docker compose -f docker-compose.services.yml build user-service

# Build with no cache
docker compose -f docker-compose.services.yml build --no-cache
```

### Run Application Services

```bash
# Start all application services
docker compose -f docker-compose.yml -f docker-compose.services.yml up -d

# Start specific services only
docker compose -f docker-compose.yml -f docker-compose.services.yml up -d api-gateway user-service product-service

# View logs
docker compose -f docker-compose.services.yml logs -f [service-name]

# Stop application services only
docker compose -f docker-compose.services.yml down
```

### Application Services Ports

| Service | Port | Health Check |
|---------|------|--------------|
| **Frontend (web-app)** | 3000 | http://localhost:3000/api/health |
| **API Gateway** | 8080 | http://localhost:8080/actuator/health |
| **User Service** | 8081 | http://localhost:8081/actuator/health |
| **Product Service** | 8082 | http://localhost:8082/actuator/health |
| **Order Service** | 8083 | http://localhost:8083/actuator/health |
| **Payment Service** | 8084 | http://localhost:8084/actuator/health |
| **Inventory Service** | 8085 | http://localhost:8085/actuator/health |
| **Cart Service** | 8086 | http://localhost:8086/actuator/health |
| **Notification Service** | 8087 | http://localhost:8087/actuator/health |
| **Search Service** | 8088 | http://localhost:8088/actuator/health |
| **Config Server** | 8888 | http://localhost:8888/actuator/health |
| **Admin Server** | 9091 | http://localhost:9091/actuator/health |

### Docker Image Details

**Backend Services (Spring Boot):**
- Base image: `eclipse-temurin:25-jdk` (build) / `eclipse-temurin:25-jre` (runtime)
- Multi-stage build with layered jar extraction
- Non-root user for security
- JVM options optimized for containers:
  - `-XX:+UseContainerSupport`
  - `-XX:MaxRAMPercentage=75.0`
  - `-XX:+UseZGC -XX:+ZGenerational`
  - `-XX:+ExitOnOutOfMemoryError`

**Frontend (Next.js):**
- Base image: `node:22-alpine`
- Multi-stage build with standalone output
- Non-root user for security
- Target image size: < 150MB

### Build Individual Services

```bash
# From project root directory

# Build backend service
docker build -t ecommerce/user-service:latest -f services/user-service/Dockerfile .
docker build -t ecommerce/product-service:latest -f services/product-service/Dockerfile .
docker build -t ecommerce/api-gateway:latest -f infrastructure/api-gateway/Dockerfile .

# Build frontend
docker build -t ecommerce/web-app:latest -f frontend/web-app/Dockerfile frontend/web-app
```

### Run Individual Containers

```bash
# Run backend service (requires infrastructure running)
docker run -d --name user-service \
  --network ecommerce-network \
  -e SPRING_PROFILES_ACTIVE=docker \
  -e POSTGRES_HOST=postgres-user \
  -e KAFKA_BOOTSTRAP_SERVERS=kafka:29092 \
  -p 8081:8081 \
  ecommerce/user-service:latest

# Run frontend
docker run -d --name web-app \
  --network ecommerce-network \
  -e NODE_ENV=production \
  -e NEXT_PUBLIC_API_URL=http://api-gateway:8080 \
  -p 3000:3000 \
  ecommerce/web-app:latest
```

### Full Stack Startup (Recommended)

```bash
# 1. Create network (if not exists)
docker network create ecommerce-network 2>/dev/null || true

# 2. Start infrastructure services
docker compose up -d
echo "Waiting for infrastructure services..."
sleep 30

# 3. Build and start application services
docker compose -f docker-compose.services.yml build
docker compose -f docker-compose.yml -f docker-compose.services.yml up -d

# 4. Check all services
docker compose -f docker-compose.yml -f docker-compose.services.yml ps
```

### Resource Limits

Each service has configured memory limits:

| Service Type | Memory Limit | Memory Reserved |
|--------------|--------------|-----------------|
| **Backend Services** | 512MB | 256MB |
| **Config/Admin Server** | 384MB | 256MB |
| **Cart/Notification** | 384MB | 256MB |
| **Frontend** | 512MB | 256MB |

## Services Overview

### Identity & Security

| Service | Port | URL | Credentials |
|---------|------|-----|-------------|
| **Keycloak** | 8180 | http://localhost:8180 | admin / admin |
| **Vault** | 8200 | http://localhost:8200 | Token: dev-root-token |

### Databases

| Service | Port | Database | Credentials |
|---------|------|----------|-------------|
| **PostgreSQL (User)** | 5432 | userdb | user_service / user_password |
| **PostgreSQL (Product)** | 5433 | productdb | product_service / product_password |
| **PostgreSQL (Order)** | 5434 | orderdb | order_service / order_password |
| **MongoDB** | 27017 | notificationdb | admin / admin_password |
| **Redis** | 6379 | - | - |

### Messaging

| Service | Port | URL |
|---------|------|-----|
| **Kafka** | 9092 | localhost:9092 |
| **Kafka UI** | 8089 | http://localhost:8089 |
| **Zookeeper** | 2181 | localhost:2181 |

### Search

| Service | Port | URL |
|---------|------|-----|
| **Elasticsearch** | 9200 | http://localhost:9200 |

### Observability

| Service | Port | URL | Purpose |
|---------|------|-----|---------|
| **Jaeger** | 16686 | http://localhost:16686 | Distributed Tracing UI |
| **Prometheus** | 9090 | http://localhost:9090 | Metrics Collection |
| **Alertmanager** | 9093 | http://localhost:9093 | Alert Management |
| **Grafana** | 3001 | http://localhost:3001 (admin/admin) | Dashboards & Visualization |
| **OTel Collector** | 4317/4318 | gRPC/HTTP: localhost:4317/4318 | Telemetry Pipeline |
| **Elasticsearch** | 9200 | http://localhost:9200 | Log Storage |
| **Logstash** | 5000 | TCP: localhost:5000 | Log Processing |
| **Kibana** | 5601 | http://localhost:5601 | Log Visualization |

### Feature Flags

| Service | Port | URL | Credentials |
|---------|------|-----|-------------|
| **Unleash** | 4242 | http://localhost:4242 | admin / unleash4all |

## Keycloak Configuration

### Realm: ecommerce

Pre-configured realm with:
- **Clients**: api-gateway, frontend-app
- **Roles**: ADMIN, USER
- **Groups**: administrators, customers

### Test Users

| Username | Password | Roles |
|----------|----------|-------|
| admin | Admin@123 | ADMIN, USER |
| user | User@123 | USER |

### Important URLs

- Admin Console: http://localhost:8180/admin
- Account Console: http://localhost:8180/realms/ecommerce/account
- OpenID Config: http://localhost:8180/realms/ecommerce/.well-known/openid-configuration
- Token Endpoint: http://localhost:8180/realms/ecommerce/protocol/openid-connect/token

### Get Access Token

```bash
# Using password grant (for testing only)
curl -X POST http://localhost:8180/realms/ecommerce/protocol/openid-connect/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=api-gateway" \
  -d "client_secret=api-gateway-secret" \
  -d "grant_type=password" \
  -d "username=admin" \
  -d "password=Admin@123"
```

## HashiCorp Vault

### Development Mode

Vault runs in dev mode with an in-memory backend. **Data is lost on restart.**

### Initialize Vault

After starting Vault, run the initialization script:

```bash
docker exec -it ecommerce-vault sh /vault/scripts/init-vault.sh
```

### Secrets Structure

```
secret/ecommerce/
├── shared/
│   ├── database      # Database credentials
│   ├── redis         # Redis configuration
│   ├── kafka         # Kafka configuration
│   ├── mongodb       # MongoDB URI
│   ├── elasticsearch # Elasticsearch URI
│   └── keycloak      # Keycloak configuration
├── user-service/     # Service-specific secrets
├── product-service/
├── order-service/
├── payment-service/
├── notification-service/
└── api-gateway/
```

### Access Vault CLI

```bash
docker exec -it ecommerce-vault sh
export VAULT_ADDR='http://127.0.0.1:8200'
export VAULT_TOKEN='dev-root-token'

# List secrets
vault kv list secret/ecommerce/

# Read a secret
vault kv get secret/ecommerce/shared/database
```

## Unleash Feature Flags

### Default Tokens

| Type | Token |
|------|-------|
| Client API | development.unleash-insecure-api-token |
| Frontend API | development.unleash-insecure-frontend-api-token |

### Create Feature Flags

1. Access Unleash UI: http://localhost:4242
2. Login with admin / unleash4all
3. Create a new feature flag
4. Configure activation strategy

### Integration

**Spring Boot:**
```java
@Autowired
private Unleash unleash;

if (unleash.isEnabled("new-feature")) {
    // New feature code
}
```

**Next.js:**
```tsx
import { useFlag } from "@unleash/nextjs/client";

const enabled = useFlag("new-feature");
```

## Observability Stack

### Three Pillars of Observability

| Pillar | Tools | Purpose |
|--------|-------|---------|
| **Logs** | ELK (Elasticsearch + Logstash + Kibana) | Centralized logging |
| **Metrics** | Prometheus + Grafana | Performance monitoring, alerting |
| **Traces** | OpenTelemetry + Jaeger | Distributed tracing |

### Grafana Dashboards

Pre-configured dashboards available at http://localhost:3001:

- **Services Overview**: Health status, request rates, error rates across all services
- **JVM Metrics**: Heap/non-heap memory, GC, threads per service
- **HTTP Metrics**: Request rates, latencies (P50/P95/P99), error rates

### Prometheus Alerting

Alerting rules are configured for:

- **Service Availability**: Service down, high restart rate
- **HTTP Requests**: High error rate (5xx), high latency (P95/P99)
- **JVM Memory**: High heap usage, excessive GC
- **Database**: Connection pool exhaustion, slow queries
- **Circuit Breakers**: Open/half-open states

View active alerts: http://localhost:9090/alerts

### Kibana Logs

Access Kibana at http://localhost:5601 to view logs:

1. Go to Management > Stack Management > Index Patterns
2. Create index pattern: `ecommerce-logs-*`
3. Select `@timestamp` as time field
4. Go to Discover to view logs

### OpenTelemetry Configuration

Services should export telemetry to:

- **OTLP gRPC**: `http://otel-collector:4317`
- **OTLP HTTP**: `http://otel-collector:4318`

Environment variables:
```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
OTEL_SAMPLING_PROBABILITY=1.0  # 100% in dev, lower in prod
```

## Troubleshooting

### Keycloak not starting
```bash
# Check if PostgreSQL is healthy
docker compose logs postgres-keycloak

# Restart Keycloak
docker compose restart keycloak
```

### Kafka connection issues
```bash
# Wait for Kafka to be ready
docker compose logs kafka

# Verify topics
docker exec -it ecommerce-kafka kafka-topics --bootstrap-server localhost:9092 --list
```

### Reset everything
```bash
docker compose down -v
docker compose up -d
```

## Production Considerations

1. **Keycloak**: Use external PostgreSQL, configure HTTPS, set proper admin credentials
2. **Vault**: Use proper storage backend (Consul, etc.), initialize with unseal keys
3. **Unleash**: Change default admin password, configure proper API tokens
4. **Databases**: Use managed services or configure proper persistence
5. **Observability**: Configure proper retention policies and alerting
