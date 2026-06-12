package com.ecommerce.order.event.consumer;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Consumer for Dead Letter Queue (DLQ) topics related to saga responses.
 *
 * When saga response processing fails after max retries (configured in KafkaDlqConfig),
 * messages are routed to *.dlq topics. This consumer logs them for alerting and
 * manual investigation.
 *
 * In production, this should integrate with alerting systems (PagerDuty, Slack, etc.)
 * to notify ops teams about failed saga messages that need manual intervention.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SagaDlqConsumer {

    private static final String DLQ_INVENTORY_RESERVED = "inventory.reserved.response.dlq";
    private static final String DLQ_PAYMENT_PROCESSED = "payment.processed.response.dlq";
    private static final String DLQ_INVENTORY_RELEASED = "inventory.released.response.dlq";

    @KafkaListener(
            topics = {DLQ_INVENTORY_RESERVED, DLQ_PAYMENT_PROCESSED, DLQ_INVENTORY_RELEASED},
            groupId = "order-service-dlq"
    )
    public void handleDlqMessage(ConsumerRecord<String, Object> record) {
        log.error(
                "[DLQ] Failed saga message — topic: {}, key: {}, partition: {}, offset: {}, value: {}",
                record.topic(),
                record.key(),
                record.partition(),
                record.offset(),
                record.value()
        );

        // Extract original topic for context
        String originalTopic = record.topic().replace(".dlq", "");

        log.error(
                "[DLQ] MANUAL INTERVENTION REQUIRED — orderId: {}, originalTopic: {}. " +
                        "This message failed after max retries. Check logs for root cause and " +
                        "manually verify saga state in DB table saga_instances (order_id={}).",
                record.key(), originalTopic, record.key()
        );

        // TODO: Integrate with alerting system (Slack webhook, PagerDuty, etc.)
        // alertingService.sendAlert(AlertLevel.CRITICAL, "Saga DLQ message", details);
    }
}
