package com.ecommerce.product.event.consumer;

import com.ecommerce.event.dto.OrderCompletedEvent;
import com.ecommerce.event.dto.OrderItemEvent;
import com.ecommerce.product.model.entity.PurchaseRecord;
import com.ecommerce.product.repository.PurchaseRecordRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderCompletedEventConsumer {

    private final PurchaseRecordRepository purchaseRecordRepository;

    @KafkaListener(topics = "order.completed", groupId = "product-service-group")
    @Transactional
    public void handleOrderCompleted(OrderCompletedEvent event) {
        log.info("Received order.completed event: orderId={}, userId={}, items={}",
                event.getOrderId(), event.getUserId(),
                event.getItems() != null ? event.getItems().size() : 0);

        if (event.getItems() == null || event.getItems().isEmpty()) {
            log.warn("OrderCompletedEvent has no items, skipping: orderId={}", event.getOrderId());
            return;
        }

        UUID userId = UUID.fromString(event.getUserId());
        UUID orderId = UUID.fromString(event.getOrderId());
        Instant purchasedAt = event.getCompletedAt() != null ? event.getCompletedAt() : Instant.now();

        for (OrderItemEvent item : event.getItems()) {
            try {
                PurchaseRecord record = PurchaseRecord.builder()
                        .userId(userId)
                        .productId(UUID.fromString(item.getProductId()))
                        .orderId(orderId)
                        .purchasedAt(purchasedAt)
                        .build();
                purchaseRecordRepository.save(record);
                log.debug("Purchase record saved: userId={}, productId={}", userId, item.getProductId());
            } catch (DataIntegrityViolationException e) {
                log.debug("Purchase record already exists (idempotent): userId={}, productId={}, orderId={}",
                        userId, item.getProductId(), orderId);
            }
        }
    }
}
