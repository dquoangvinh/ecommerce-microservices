# ============================================
# Notification Service Dockerfile (Production-ready)
# ============================================

FROM eclipse-temurin:25-jre-alpine

LABEL maintainer="ecommerce-team" \
      service="notification-service" \
      version="1.0.0"

ENV SERVICE_NAME=notification-service \
    SERVER_PORT=8087 \
    SPRING_PROFILES_ACTIVE=docker \
    TZ=UTC \
    JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:InitialRAMPercentage=50.0 -XX:+UseZGC -XX:+ZGenerational -XX:+ExitOnOutOfMemoryError -Djava.security.egd=file:/dev/./urandom"

RUN apk add --no-cache curl && \
    addgroup -g 1000 appgroup && \
    adduser -u 1000 -G appgroup -s /bin/sh -D appuser

WORKDIR /app

COPY --chown=1000:1000 services/notification-service/target/notification-service-*.jar app.jar

USER 1000

EXPOSE 8087

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8087/actuator/health/liveness || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
