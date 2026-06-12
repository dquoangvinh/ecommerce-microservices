package com.ecommerce.order.event.consumer;

import com.ecommerce.event.dto.saga.InventoryReleaseResponse;
import com.ecommerce.event.dto.saga.InventoryReservationResponse;
import com.ecommerce.event.dto.saga.PaymentProcessResponse;
import com.ecommerce.event.dto.saga.PaymentRefundResponse;

import com.ecommerce.order.saga.OrderSagaOrchestrator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Kafka consumer for saga-related events.
 * Listens for responses from other services during saga execution.
 *
 * Messages arrive as JSON strings from the outbox publisher.
 * StringJsonMessageConverter (configured in KafkaConfig) auto-converts
 * JSON to the typed parameter based on method signature.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SagaEventConsumer {

    private static final String TOPIC_INVENTORY_RESERVED = "inventory.reserved.response";
    private static final String TOPIC_PAYMENT_PROCESSED = "payment.processed.response";
    private static final String TOPIC_INVENTORY_RELEASED = "inventory.released.response";
    private static final String TOPIC_PAYMENT_REFUNDED = "payment.refund.response";

    private final OrderSagaOrchestrator sagaOrchestrator;

    @KafkaListener(topics = TOPIC_INVENTORY_RESERVED, groupId = "order-service-saga")
    public void onInventoryReservedResponse(InventoryReservationResponse event) {
        UUID orderId = UUID.fromString(event.getOrderId().toString());
        String productId = event.getProductId() != null ? event.getProductId().toString() : null;

        log.info("Received inventory reserved response: orderId={}, productId={}, success={}",
                orderId, productId, event.isSuccess());

        try {
            String reason = event.getReason() != null ? event.getReason().toString() : "";
            sagaOrchestrator.onInventoryReserved(orderId, productId, event.isSuccess(), reason);
        } catch (Exception e) {
            log.error("Error processing inventory reserved response for order: {}, product: {}", orderId, productId, e);
            throw e;
        }
    }

    @KafkaListener(topics = TOPIC_PAYMENT_PROCESSED, groupId = "order-service-saga")
    public void onPaymentProcessedResponse(PaymentProcessResponse event) {
        UUID orderId = UUID.fromString(event.getOrderId().toString());

        log.info("Received payment processed response: orderId={}, success={}", orderId, event.isSuccess());

        try {
            UUID paymentId = event.getPaymentId() != null
                    ? UUID.fromString(event.getPaymentId().toString())
                    : null;
            String reason = event.getReason() != null ? event.getReason().toString() : "";

            sagaOrchestrator.onPaymentProcessed(orderId, paymentId, event.isSuccess(), reason);
        } catch (Exception e) {
            log.error("Error processing payment response for order: {}", orderId, e);
            throw e;
        }
    }

    @KafkaListener(topics = TOPIC_INVENTORY_RELEASED, groupId = "order-service-saga")
    public void onInventoryReleasedResponse(InventoryReleaseResponse event) {
        String orderId = event.getOrderId().toString();

        log.info("Received inventory released response: orderId={}, success={}", orderId, event.isSuccess());

        try {
            sagaOrchestrator.onInventoryReleaseConfirmed(UUID.fromString(orderId), event.isSuccess());
        } catch (Exception e) {
            log.error("Error processing inventory release confirmation for order: {}", orderId, e);
            throw e;
        }
    }

    @KafkaListener(topics = TOPIC_PAYMENT_REFUNDED, groupId = "order-service-saga")
    public void onPaymentRefundResponse(PaymentRefundResponse event) {
        String orderId = event.getOrderId();

        log.info("Received payment refund response: orderId={}, success={}", orderId, event.isSuccess());

        try {
            sagaOrchestrator.onRefundConfirmed(UUID.fromString(orderId), event.isSuccess());
        } catch (Exception e) {
            log.error("Error processing payment refund confirmation for order: {}", orderId, e);
            throw e;
        }
    }

}
