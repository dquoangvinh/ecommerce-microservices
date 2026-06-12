package com.ecommerce.common.health;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.admin.AdminClient;
import org.apache.kafka.clients.admin.DescribeClusterOptions;
import org.apache.kafka.clients.admin.DescribeClusterResult;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.TimeUnit;

/**
 * Health indicator for Kafka connectivity.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnClass(KafkaAdmin.class)
@ConditionalOnBean(KafkaAdmin.class)
public class KafkaHealthIndicator implements HealthIndicator {

    private final KafkaAdmin kafkaAdmin;

    private static final int TIMEOUT_SECONDS = 5;

    @Override
    public Health health() {
        Instant start = Instant.now();

        try (AdminClient adminClient = AdminClient.create(kafkaAdmin.getConfigurationProperties())) {
            DescribeClusterOptions options = new DescribeClusterOptions()
                    .timeoutMs((int) TimeUnit.SECONDS.toMillis(TIMEOUT_SECONDS));

            DescribeClusterResult cluster = adminClient.describeCluster(options);

            String clusterId = cluster.clusterId().get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            int nodeCount = cluster.nodes().get(TIMEOUT_SECONDS, TimeUnit.SECONDS).size();

            Duration responseTime = Duration.between(start, Instant.now());

            return Health.up()
                    .withDetail("clusterId", clusterId)
                    .withDetail("nodeCount", nodeCount)
                    .withDetail("responseTimeMs", responseTime.toMillis())
                    .build();

        } catch (Exception e) {
            Duration responseTime = Duration.between(start, Instant.now());
            log.error("Kafka health check failed", e);

            return Health.down()
                    .withDetail("responseTimeMs", responseTime.toMillis())
                    .withDetail("error", e.getMessage())
                    .withException(e)
                    .build();
        }
    }
}
