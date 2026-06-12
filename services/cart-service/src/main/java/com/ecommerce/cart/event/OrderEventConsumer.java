package com.ecommerce.cart.event;

import com.ecommerce.cart.service.CartService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

/**
 * Kafka consumer for order-related events.
 * Clears the user's cart when an order is successfully created (saga completed).
 *
 * <p>This is the backend safety net for cart clearing. The frontend also calls
 * clearCart() optimistically after placing an order, but if the frontend fails
 * (network error, browser crash), this consumer ensures the cart is still cleared.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OrderEventConsumer {

    private final CartService cartService;

    /**
     * Handle order.created events — clear the user's cart after successful order.
     *
     * <p>Event payload (from SagaStepExecutor.completeSaga):
     * userId, orderId, orderNumber, totalAmount, currency, paymentMethod, items</p>
     */
    @KafkaListener(topics = "order.created", groupId = "cart-service")
    public void handleOrderCreated(Map<String, Object> event) {
        log.info("Received order.created event: {}", event);

        try {
            String userIdStr = (String) event.get("userId");
            String orderNumber = (String) event.get("orderNumber");

            if (userIdStr == null) {
                log.error("Missing userId in order.created event: {}", event);
                return;
            }

            UUID userId = UUID.fromString(userIdStr);
            cartService.clearCart(userId);

            log.info("Cart cleared for user {} after order {} created", userId, orderNumber);
        } catch (Exception e) {
            log.error("Error processing order.created event for cart clearing: {}", event, e);
        }
    }
}
