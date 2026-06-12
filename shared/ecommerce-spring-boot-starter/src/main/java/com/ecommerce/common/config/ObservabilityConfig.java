package com.ecommerce.common.config;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Tag;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.micrometer.metrics.autoconfigure.MeterRegistryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * Observability configuration for metrics, tracing, and logging.
 *
 * This configuration sets up:
 * - Common tags for all metrics (service name, environment)
 * - Micrometer registry customization
 *
 * OpenTelemetry tracing is auto-configured via spring-boot-starter-opentelemetry.
 */
@Slf4j
@Configuration
public class ObservabilityConfig {

    @Value("${spring.application.name:unknown}")
    private String applicationName;

    @Value("${spring.profiles.active:default}")
    private String activeProfile;

    /**
     * Customize MeterRegistry with common tags.
     * All metrics will include these tags for better filtering in Grafana.
     */
    @Bean
    public MeterRegistryCustomizer<MeterRegistry> metricsCommonTags() {
        return registry -> registry.config()
                .commonTags(List.of(
                        Tag.of("application", applicationName),
                        Tag.of("environment", activeProfile)
                ));
    }
}
