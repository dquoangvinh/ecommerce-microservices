# TechHub — E-Commerce Microservices Platform

A full-stack e-commerce platform built as a graduation project to practice **production-style
microservices**: event-driven services, distributed transactions with the **Saga pattern**,
**OAuth2/OIDC** security, an **ML-based product recommender**, and end-to-end **observability**.

> ⚠️ This is a **learning / portfolio project**, not a production system. See
> [Known limitations](#known-limitations) for an honest scope statement.

---

## Tech stack

| Area | Technologies |
|------|--------------|
| **Backend** | Java 25, Spring Boot, Spring Security (OAuth2 Resource Server), Spring Cloud Gateway, Spring Data JPA, Apache Kafka, Resilience4j |
| **Data** | PostgreSQL, Redis, MongoDB, Elasticsearch |
| **AI / ML** | Python, FastAPI, Sentence-Transformers + `pgvector`, LightGBM |
| **Frontend** | Next.js, React, TypeScript, Tailwind CSS |
| **Identity** | Keycloak (OAuth2 / OIDC) |
| **Observability** | OpenTelemetry, Prometheus, Grafana, Loki, Jaeger |
| **Infra / CI** | Docker & Docker Compose, GitHub Actions (multi-arch images, Trivy, CodeQL) |

---

## Architecture

```
                          ┌────────────────┐
                          │    Next.js      │  storefront + admin
                          └───────┬─────────┘
                                  │  REST / JWT
                          ┌───────▼─────────┐      ┌──────────────┐
                          │  API Gateway    │◄────►│   Keycloak   │  OAuth2/OIDC
                          │ JWT · rate-limit│      └──────────────┘
                          │ · circuit-break │
                          └───────┬─────────┘
      ┌──────────┬──────────┬─────┴─────┬──────────┬──────────┬──────────┐
      ▼          ▼          ▼           ▼          ▼          ▼          ▼
    user      product     order      payment   inventory    cart       search
  (Postgres)(Postgres)  (Postgres)  (Postgres)(Postgres)  (Redis)  (Elasticsearch)
      │          │          │           │          │
      └──────────┴───── Apache Kafka (events · Saga · transactional outbox) ──────┐
                                  │                                                │
                          ┌───────▼────────┐                          ┌───────────▼─────────┐
                          │  notification  │                          │  recommendation-ml  │
                          │   (MongoDB)    │                          │ FastAPI · pgvector  │
                          └────────────────┘                          │ · LightGBM re-rank  │
                                                                       └─────────────────────┘
```

Each business service owns its own database (database-per-service). Services communicate
**asynchronously over Kafka**; the order checkout is an **orchestrated Saga** with compensating
transactions and a **transactional outbox** for reliable event publishing.

---

## Key features

- **9 Spring Boot microservices** behind a Spring Cloud Gateway, fully containerized.
- **Distributed checkout (Saga):** Order → Inventory → Payment → Notification, with automatic
  compensation when a step fails.
- **Security:** OAuth2/OIDC via Keycloak; JWT validated at the gateway **and** per service
  (defense in depth); role-based access with `@PreAuthorize`.
- **Concurrency safety:** pessimistic locking prevents stock oversell under concurrent orders.
- **Resilience:** Resilience4j circuit breakers, retries and timeouts on inter-service calls.
- **AI recommendations:** a Python/FastAPI service with content embeddings (`pgvector`) and a
  LightGBM re-ranker.
- **Observability:** OpenTelemetry tracing + Prometheus/Grafana metrics + Loki logs.
- **Testing:** JUnit, Mockito, Testcontainers, Gatling/k6 (load) and Playwright (E2E).
- **CI/CD:** GitHub Actions building multi-arch Docker images with Trivy + CodeQL scanning.

---

## Getting started

**Prerequisites:** Docker & Docker Compose, JDK 25, Node.js 22.

```bash
# 1) Infrastructure (Postgres, Redis, Kafka, Keycloak, Mongo, Elasticsearch)
docker compose -f docker/docker-compose.yml up -d

# 2) Application services + frontend
docker compose -f docker/docker-compose.yml -f docker/docker-compose.services.yml up -d
```

Frontend: <http://localhost:3000> · API Gateway: <http://localhost:8080> ·
Keycloak: <http://localhost:8180>

Configuration is via environment variables — copy `docker/.env.example` to `docker/.env`
and fill in your own values (no secrets are committed to this repo).

---

## Project structure

```
infrastructure/   API Gateway, config
services/         user · product · order · payment · inventory · cart · notification · search
                  recommendation-ml (Python/FastAPI)
shared/           shared Spring Boot starter (security, common libs)
frontend/web-app/ Next.js storefront + admin
docker/           Docker Compose files, service configs
.github/          CI/CD workflows
```

---

## Known limitations

Honest scope — this is a learning project optimized for breadth, not production hardening:

- **Single-instance datastores** (no replication/HA); intended for local/demo, not high availability.
- **No real payment settlement** — payment providers run in **sandbox/test** mode.
- **Not load-/security-hardened for production** (no TLS termination, secrets are env-based, not a vault).
- Test coverage is uneven across services.

These are intentional trade-offs for a solo capstone; the goal was to learn and demonstrate the
end-to-end architecture, not to ship a commercial system.

---

## License

MIT — see [LICENSE](LICENSE).
