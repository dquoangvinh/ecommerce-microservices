package com.ecommerce.order.config;

import org.springframework.boot.test.context.TestConfiguration;

/**
 * Test configuration for Redis-related beans.
 *
 * Note: This configuration intentionally does NOT provide StringRedisTemplate bean.
 * This ensures that @ConditionalOnBean(StringRedisTemplate.class) checks fail
 * and the Redis-dependent beans (SagaStateRepository, IdempotencyService, etc.)
 * are not created during tests.
 *
 * The OrderSagaOrchestrator and SagaEventConsumer are mocked via @MockitoBean
 * in the test classes, so they don't need these dependencies.
 */
@TestConfiguration
public class TestRedisConfig {
    // Empty - we don't want to provide any Redis beans for tests
    // This ensures @ConditionalOnBean checks fail naturally
}
