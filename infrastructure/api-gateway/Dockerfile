# ============================================
# API Gateway Dockerfile (Production-ready)
# ============================================
# Uses pre-built JAR for faster builds
# Build JAR first: mvn clean package -pl infrastructure/api-gateway -am -DskipTests
# ============================================

FROM eclipse-temurin:25-jre-alpine

LABEL maintainer="ecommerce-team" \
      service="api-gateway" \
      version="1.0.0"

# Environment variables
ENV SERVICE_NAME=api-gateway \
    SERVER_PORT=8080 \
    SPRING_PROFILES_ACTIVE=docker \
    TZ=UTC \
    JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:InitialRAMPercentage=50.0 -XX:+UseZGC -XX:+ZGenerational -XX:+ExitOnOutOfMemoryError -Djava.security.egd=file:/dev/./urandom"

# Install curl for health checks, create non-root user
RUN apk add --no-cache curl && \
    addgroup -g 1000 appgroup && \
    adduser -u 1000 -G appgroup -s /bin/sh -D appuser

WORKDIR /app

# Copy pre-built JAR
COPY --chown=1000:1000 infrastructure/api-gateway/target/*.jar app.jar

USER 1000

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8080/actuator/health/liveness || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
