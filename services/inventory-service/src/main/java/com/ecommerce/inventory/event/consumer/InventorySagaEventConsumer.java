package com.ecommerce.inventory.event.consumer;

import com.ecommerce.event.dto.saga.InventoryConfirmRequest;
import com.ecommerce.event.dto.saga.InventoryReleaseRequest;
import com.ecommerce.event.dto.saga.InventoryReservationRequest;
import com.ecommerce.inventory.model.dto.ReserveStockRequest;
import com.ecommerce.inventory.service.InventoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Kafka consumer for handling saga-related inventory events.
 * Listens for inventory reserve/release requests from order-service saga orchestrator.
 *
 * Saga responses are published via transactional outbox (not fire-and-forget)
 * to guarantee at-least-once delivery back to the saga orchestrator.
 * The service layer methods ensure business logic + outbox write commit atomically.
 *
 * Messages arrive as JSON strings from the outbox publisher.
 * StringJsonMessageConverter (configured in KafkaConfig) auto-converts
 * JSON to the typed parameter based on method signature.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InventorySagaEventConsumer {

    private final InventoryService inventoryService;

    @KafkaListener(topics = "inventory.reserve.request", groupId = "inventory-saga")
    public void handleReserveRequest(InventoryReservationRequest event) {
        log.info("Received inventory reserve request: orderId={}, productId={}, quantity={}",
                event.getOrderId(), event.getProductId(), event.getQuantity());

        String orderId = event.getOrderId().toString();

        try {
            UUID productId = UUID.fromString(event.getProductId().toString());

            ReserveStockRequest request = ReserveStockRequest.builder()
                    .productId(productId)
                    .orderId(UUID.fromString(orderId))
                    .quantity(event.getQuantity())
                    .build();

            inventoryService.reserveStockForSaga(request, orderId, event.getProductId().toString());

            log.info("Stock reserved successfully for order: {}, productId: {}", orderId, event.getProductId());

        } catch (Exception e) {
            log.error("Failed to reserve stock for order: {}, productId: {} - {}", orderId, event.getProductId(), e.getMessage());
            inventoryService.publishSagaReservationFailure(orderId, event.getProductId().toString(), e.getMessage());
        }
    }

    @KafkaListener(topics = "inventory.release.request", groupId = "inventory-saga")
    public void handleReleaseRequest(InventoryReleaseRequest event) {
        log.info("Received inventory release request: orderId={}", event.getOrderId());

        String orderId = event.getOrderId().toString();
        String reason = event.getReason() != null ? event.getReason().toString() : "Order cancelled";

        try {
            inventoryService.releaseReservationForSaga(UUID.fromString(orderId), reason);

            log.info("Stock released successfully for order: {}", orderId);

        } catch (Exception e) {
            log.error("Failed to release stock for order: {} - {}", orderId, e.getMessage());
            inventoryService.publishSagaReleaseFailure(orderId, e.getMessage());
        }
    }

    @KafkaListener(topics = "inventory.confirm.request", groupId = "inventory-saga")
    public void handleConfirmRequest(InventoryConfirmRequest event) {
        log.info("Received inventory confirm request: orderId={}", event.getOrderId());

        String orderId = event.getOrderId().toString();

        try {
            inventoryService.confirmReservation(UUID.fromString(orderId));
            log.info("Reservation confirmed for order: {}", orderId);
        } catch (Exception e) {
            log.error("Failed to confirm reservation for order: {} - {}", orderId, e.getMessage());
        }
    }
}
