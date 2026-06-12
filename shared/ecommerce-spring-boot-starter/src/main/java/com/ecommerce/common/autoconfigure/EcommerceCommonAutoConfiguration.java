package com.ecommerce.common.autoconfigure;

import com.ecommerce.common.config.JpaAuditingConfig;
import com.ecommerce.common.config.ObservabilityConfig;
import com.ecommerce.common.exception.GlobalExceptionHandler;
import com.ecommerce.common.health.CustomHealthIndicator;
import com.ecommerce.common.health.KafkaHealthIndicator;
import com.ecommerce.common.health.RedisHealthIndicator;
import com.ecommerce.common.lifecycle.GracefulShutdownConfig;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Import;

/**
 * Auto-configuration for E-commerce common cross-cutting concerns.
 *
 * Provides: JPA auditing, observability, exception handling, health indicators,
 * and graceful shutdown.
 *
 * Resilience4j is configured via YAML properties (application.yml) and
 * auto-configured by resilience4j-spring-boot4. No custom ResilienceConfig needed.
 *
 * All imported classes have their own conditional annotations:
 * - JpaAuditingConfig: @ConditionalOnProperty("app.jpa.auditing.enabled")
 * - CustomHealthIndicator: @ConditionalOnBean(DataSource.class)
 * - KafkaHealthIndicator: @ConditionalOnClass(KafkaAdmin.class)
 * - RedisHealthIndicator: @ConditionalOnClass(RedisConnectionFactory.class)
 */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@Import({
        JpaAuditingConfig.class,
        ObservabilityConfig.class,
        GlobalExceptionHandler.class,
        CustomHealthIndicator.class,
        KafkaHealthIndicator.class,
        RedisHealthIndicator.class,
        GracefulShutdownConfig.class
})
public class EcommerceCommonAutoConfiguration {
}
