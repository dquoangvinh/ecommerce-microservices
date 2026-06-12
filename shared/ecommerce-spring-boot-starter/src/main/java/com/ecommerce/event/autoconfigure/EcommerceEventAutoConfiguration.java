package com.ecommerce.event.autoconfigure;

import com.ecommerce.event.config.EventPublisher;
import com.ecommerce.event.config.KafkaJsonConsumerConfig;
import com.ecommerce.event.config.KafkaJsonProducerConfig;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.kafka.autoconfigure.KafkaAutoConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.kafka.core.KafkaTemplate;

/**
 * Auto-configuration for E-commerce Kafka event infrastructure.
 *
 * <p>Uses JSON serialization/deserialization with Spring Kafka's JacksonJsonSerializer/JacksonJsonDeserializer (Jackson 3).
 * Only activates when Kafka is on the classpath (spring-kafka is optional in the starter).
 * Services that need event publishing must include spring-kafka as a direct dependency.</p>
 *
 * <p>Must run before Spring Boot's KafkaAutoConfiguration so our ConsumerFactory/ProducerFactory
 * beans take precedence via @ConditionalOnMissingBean.</p>
 */
@AutoConfiguration(before = KafkaAutoConfiguration.class)
@ConditionalOnClass(KafkaTemplate.class)
@Import({
        KafkaJsonProducerConfig.class,
        KafkaJsonConsumerConfig.class,
        EventPublisher.class
})
public class EcommerceEventAutoConfiguration {
}
