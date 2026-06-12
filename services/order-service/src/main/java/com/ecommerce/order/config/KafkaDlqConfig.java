package com.ecommerce.order.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.kafka.config.ConcurrentKafkaListenerContainerFactory;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.KafkaOperations;
import org.springframework.kafka.listener.CommonErrorHandler;
import org.springframework.kafka.listener.ContainerProperties;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.ExponentialBackOff;

import java.util.Map;

/**
 * Kafka configuration with Dead Letter Queue (DLQ) support.
 * Failed messages after max retries are sent to DLQ topics.
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
@ConditionalOnBean(KafkaOperations.class)
public class KafkaDlqConfig {

    private static final String DLQ_SUFFIX = ".dlq";
    private static final long INITIAL_INTERVAL_MS = 1000L;
    private static final long MAX_INTERVAL_MS = 10000L;
    private static final double MULTIPLIER = 2.0;
    private static final int MAX_ATTEMPTS = 3;

    private final KafkaOperations<String, Object> kafkaOperations;

    /**
     * Dead Letter Publishing Recoverer to send failed messages to DLQ topics.
     * DLQ topic name is original topic + ".dlq" suffix.
     */
    @Bean
    public DeadLetterPublishingRecoverer deadLetterPublishingRecoverer() {
        return new DeadLetterPublishingRecoverer(
                kafkaOperations,
                (record, exception) -> {
                    String dlqTopic = record.topic() + DLQ_SUFFIX;
                    log.error("Sending message to DLQ: topic={}, key={}, partition={}, offset={}, exception={}",
                            dlqTopic, record.key(), record.partition(), record.offset(),
                            exception.getMessage());
                    return new TopicPartition(dlqTopic, record.partition());
                }
        );
    }

    /**
     * Error handler with exponential backoff and DLQ support.
     */
    @Bean
    public CommonErrorHandler kafkaErrorHandler(DeadLetterPublishingRecoverer recoverer) {
        ExponentialBackOff backOff = new ExponentialBackOff();
        backOff.setInitialInterval(INITIAL_INTERVAL_MS);
        backOff.setMaxInterval(MAX_INTERVAL_MS);
        backOff.setMultiplier(MULTIPLIER);
        backOff.setMaxElapsedTime(MAX_INTERVAL_MS * MAX_ATTEMPTS);

        DefaultErrorHandler errorHandler = new DefaultErrorHandler(recoverer, backOff);

        // Log retry attempts
        errorHandler.setRetryListeners((record, ex, deliveryAttempt) -> {
            log.warn("Retry attempt {} for topic={}, key={}, exception={}",
                    deliveryAttempt, record.topic(), record.key(), ex.getMessage());
        });

        return errorHandler;
    }

    /**
     * Kafka listener container factory with DLQ error handler.
     * Marked as @Primary to override the default factory from event-lib.
     */
    @Bean
    @Primary
    public ConcurrentKafkaListenerContainerFactory<String, Object> kafkaListenerContainerFactory(
            ConsumerFactory<String, Object> consumerFactory,
            CommonErrorHandler kafkaErrorHandler) {

        ConcurrentKafkaListenerContainerFactory<String, Object> factory =
                new ConcurrentKafkaListenerContainerFactory<>();
        factory.setConsumerFactory(consumerFactory);
        factory.getContainerProperties().setAckMode(ContainerProperties.AckMode.RECORD);
        factory.setCommonErrorHandler(kafkaErrorHandler);

        return factory;
    }

}
