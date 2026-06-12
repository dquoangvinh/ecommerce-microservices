package com.ecommerce.event.outbox;

import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Auto-configuration for the Transactional Outbox pattern.
 *
 * <p>Only activates when both JPA (EntityManager) and Kafka (KafkaTemplate)
 * are on the classpath — i.e., services that use a relational DB AND publish events.
 * Services like cart-service (Redis only) or notification-service (MongoDB) are excluded.</p>
 */
@AutoConfiguration
@ConditionalOnClass({KafkaTemplate.class, jakarta.persistence.EntityManager.class})
@ConditionalOnBean(KafkaTemplate.class)
@EnableScheduling
public class OutboxAutoConfiguration {

    @Bean
    public OutboxEventPublisher outboxEventPublisher(OutboxEventRepository outboxEventRepository) {
        return new OutboxEventPublisher(outboxEventRepository);
    }

    @Bean
    public KafkaTemplate<String, String> outboxKafkaTemplate(ProducerFactory<String, Object> producerFactory) {
        // Create a dedicated KafkaTemplate with StringSerializer for values.
        // The outbox payload is already JSON-serialized, so we must NOT use
        // JacksonJsonSerializer (which would double-encode the string).
        var configs = new java.util.HashMap<>(producerFactory.getConfigurationProperties());
        configs.put(org.apache.kafka.clients.producer.ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        var stringProducerFactory = new DefaultKafkaProducerFactory<String, String>(configs);
        // Do NOT enable observation here — it creates a new trace per send,
        // overriding our manually injected traceparent header from the outbox table.
        return new KafkaTemplate<>(stringProducerFactory);
    }

    @Bean
    public OutboxPoller outboxPoller(OutboxEventRepository outboxEventRepository,
                                     KafkaTemplate<String, String> outboxKafkaTemplate,
                                     PlatformTransactionManager transactionManager) {
        return new OutboxPoller(outboxEventRepository, outboxKafkaTemplate,
                new TransactionTemplate(transactionManager));
    }
}
