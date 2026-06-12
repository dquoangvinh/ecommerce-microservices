package com.ecommerce.common.health;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;

/**
 * Custom health indicator that checks database connectivity
 * with timeout and detailed status.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnBean(DataSource.class)
public class CustomHealthIndicator implements HealthIndicator {

    private final DataSource dataSource;

    private static final Duration CONNECTION_TIMEOUT = Duration.ofSeconds(5);

    @Override
    public Health health() {
        Instant start = Instant.now();

        try (Connection connection = dataSource.getConnection()) {
            boolean valid = connection.isValid((int) CONNECTION_TIMEOUT.toSeconds());

            Duration responseTime = Duration.between(start, Instant.now());

            if (valid) {
                return Health.up()
                        .withDetail("database", "PostgreSQL")
                        .withDetail("responseTimeMs", responseTime.toMillis())
                        .withDetail("connectionValid", true)
                        .build();
            } else {
                return Health.down()
                        .withDetail("database", "PostgreSQL")
                        .withDetail("responseTimeMs", responseTime.toMillis())
                        .withDetail("connectionValid", false)
                        .withDetail("error", "Connection validation failed")
                        .build();
            }
        } catch (SQLException e) {
            Duration responseTime = Duration.between(start, Instant.now());
            log.error("Database health check failed", e);

            return Health.down()
                    .withDetail("database", "PostgreSQL")
                    .withDetail("responseTimeMs", responseTime.toMillis())
                    .withDetail("error", e.getMessage())
                    .withException(e)
                    .build();
        }
    }
}
