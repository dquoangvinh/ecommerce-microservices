package com.ecommerce.event.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.stereotype.Component;

import java.util.concurrent.CompletableFuture;

/**
 * Direct Kafka event publisher (fire-and-forget).
 *
 * <p>Use this for non-transactional contexts (e.g. Kafka listener response events in saga consumers)
 * where there is no JPA transaction to be atomic with.</p>
 *
 * <p>For transactional business operations (DB write + event publish), use
 * {@link com.ecommerce.event.outbox.OutboxEventPublisher} instead, which persists the event
 * in the same DB transaction and guarantees at-least-once delivery via polling.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnClass(KafkaTemplate.class)
public class EventPublisher {

    private final KafkaTemplate<String, Object> kafkaTemplate;

    /**
     * Publish an event with an explicit key.
     */
    public void publish(String topic, String key, Object event) {
        log.info("Publishing event to topic {}: key={}, type={}",
                topic, key, event.getClass().getSimpleName());

        CompletableFuture<SendResult<String, Object>> future =
                kafkaTemplate.send(topic, key, event);

        future.whenComplete((result, ex) -> {
            if (ex == null) {
                log.debug("Event sent successfully: topic={}, partition={}, offset={}",
                        result.getRecordMetadata().topic(),
                        result.getRecordMetadata().partition(),
                        result.getRecordMetadata().offset());
            } else {
                log.error("Failed to send event: topic={}, key={}, error={}",
                        topic, key, ex.getMessage(), ex);
            }
        });
    }

    /**
     * Publish an event async with an explicit key.
     */
    public CompletableFuture<SendResult<String, Object>> publishAsync(String topic, String key, Object event) {
        log.info("Publishing event async to topic {}: key={}, type={}",
                topic, key, event.getClass().getSimpleName());

        return kafkaTemplate.send(topic, key, event);
    }

}
