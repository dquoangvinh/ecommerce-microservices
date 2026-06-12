package com.ecommerce.inventory.service;

import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.event.dto.InventoryReleasedEvent;
import com.ecommerce.inventory.model.entity.InventoryItem;
import com.ecommerce.inventory.model.entity.StockMovement;
import com.ecommerce.inventory.model.entity.StockReservation;
import com.ecommerce.inventory.repository.InventoryItemRepository;
import com.ecommerce.inventory.repository.StockMovementRepository;
import com.ecommerce.inventory.repository.StockReservationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReservationCleanupService {

    private final StockReservationRepository reservationRepository;
    private final InventoryItemRepository inventoryItemRepository;
    private final StockMovementRepository movementRepository;
    private final OutboxEventPublisher outboxEventPublisher;

    @Scheduled(fixedRate = 60000) // Run every minute
    @Transactional
    public void cleanupExpiredReservations() {
        log.debug("Running expired reservations cleanup...");

        List<StockReservation> expiredReservations = reservationRepository.findExpiredReservations(Instant.now());

        if (expiredReservations.isEmpty()) {
            return;
        }

        log.info("Found {} expired reservations to clean up", expiredReservations.size());

        for (StockReservation reservation : expiredReservations) {
            try {
                releaseExpiredReservation(reservation);
            } catch (Exception e) {
                log.error("Failed to release expired reservation: {}", reservation.getId(), e);
            }
        }
    }

    private void releaseExpiredReservation(StockReservation reservation) {
        reservation.expire();

        InventoryItem item = inventoryItemRepository.findByIdWithLock(reservation.getInventoryItem().getId())
                .orElse(null);

        if (item != null) {
            int quantityBefore = item.getQuantityAvailable();
            item.releaseReservation(reservation.getQuantity());
            inventoryItemRepository.save(item);

            // Record movement
            StockMovement movement = StockMovement.builder()
                    .inventoryItem(item)
                    .movementType(StockMovement.MovementType.RELEASED)
                    .quantity(reservation.getQuantity())
                    .quantityBefore(quantityBefore)
                    .quantityAfter(item.getQuantityAvailable())
                    .referenceId(reservation.getOrderId())
                    .referenceType("ORDER")
                    .notes("Reservation expired")
                    .build();
            movementRepository.save(movement);

            // Publish event
            InventoryReleasedEvent event = InventoryReleasedEvent.builder()
                    .metadata(EventMetadataBuilder.build("InventoryReleasedEvent", "inventory-service"))
                    .reservationId(reservation.getId().toString())
                    .productId(item.getProductId().toString())
                    .orderId(reservation.getOrderId().toString())
                    .warehouseId(item.getWarehouseId().toString())
                    .quantity(reservation.getQuantity())
                    .reason("Reservation expired")
                    .build();
            outboxEventPublisher.publish(EventTopics.INVENTORY_RELEASED, item.getProductId().toString(), event);

            log.info("Released expired reservation {} for order {}", reservation.getId(), reservation.getOrderId());
        }

        reservationRepository.save(reservation);
    }

}
