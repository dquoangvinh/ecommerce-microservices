package com.ecommerce.common.health;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Properties;

/**
 * Health indicator for Redis connectivity.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnClass(RedisTemplate.class)
@ConditionalOnBean(RedisConnectionFactory.class)
public class RedisHealthIndicator implements HealthIndicator {

    private final RedisConnectionFactory connectionFactory;

    @Override
    public Health health() {
        Instant start = Instant.now();

        try (RedisConnection connection = connectionFactory.getConnection()) {
            String pong = connection.ping();
            Properties info = connection.serverCommands().info();

            Duration responseTime = Duration.between(start, Instant.now());

            if ("PONG".equals(pong)) {
                return Health.up()
                        .withDetail("responseTimeMs", responseTime.toMillis())
                        .withDetail("version", info != null ? info.getProperty("redis_version") : "unknown")
                        .withDetail("connectedClients", info != null ? info.getProperty("connected_clients") : "unknown")
                        .withDetail("usedMemory", info != null ? info.getProperty("used_memory_human") : "unknown")
                        .build();
            } else {
                return Health.down()
                        .withDetail("responseTimeMs", responseTime.toMillis())
                        .withDetail("error", "Unexpected ping response: " + pong)
                        .build();
            }
        } catch (Exception e) {
            Duration responseTime = Duration.between(start, Instant.now());
            log.error("Redis health check failed", e);

            return Health.down()
                    .withDetail("responseTimeMs", responseTime.toMillis())
                    .withDetail("error", e.getMessage())
                    .withException(e)
                    .build();
        }
    }
}
