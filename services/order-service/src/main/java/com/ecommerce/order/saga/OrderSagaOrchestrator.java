package com.ecommerce.order.saga;

import com.ecommerce.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import com.ecommerce.order.model.entity.Order;

/**
 * Saga Orchestrator for Order Creation.
 * Follows the Eventuate Tram reference architecture:
 * - Saga state persisted in PostgreSQL (same DB as outbox) for ACID atomicity
 * - Optimistic locking (@Version via BaseEntity) prevents concurrent modification
 * - All state transitions + outbox writes commit in a single transaction
 * <p>Order Creation Saga Steps:
 * 1. Create Order (PENDING)
 * 2. Reserve Inventory - If fails, cancel order
 * 3. Process Payment (pivot transaction) - If fails, release inventory, cancel order
 * 4. Complete Order (retryable - guaranteed to eventually succeed)
 * <p>Compensating Actions:
 * - Release inventory reservation
 * - Log warning for manual refund (if payment was processed)
 * - Update order status to CANCELLED/FAILED
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OrderSagaOrchestrator {

    private static final String SAGA_NOT_FOUND = "Saga state not found for order: {}";

    private final OrderRepository orderRepository;
    private final SagaStateRepository sagaStateRepository;
    private final SagaStepExecutor stepExecutor;

    @Transactional
    public OrderSagaState startSaga(Order order) {
        log.info("Starting saga for order: {}", order.getOrderNumber());

        OrderSagaState state = OrderSagaState.createFrom(order);
        sagaStateRepository.save(state);

        // Step 1: Request inventory reservation for all items
        stepExecutor.requestInventoryReservation(order, state);

        return state;
    }

    /**
     * Handle inventory reservation response for a single item.
     * Aggregates responses - only proceeds to payment when ALL items are reserved.
     * If any item fails, immediately triggers compensation for already-reserved items.
     * <p>Thread safety: @Version (optimistic locking) on OrderSagaState prevents
     * concurrent modifications. If two threads read the same version and both try
     * to save, the second one gets OptimisticLockException - handled by Kafka retry.
     */
    @Transactional
    public void onInventoryReserved(UUID orderId, String productId, boolean success, String reason) {
        OrderSagaState state = sagaStateRepository.findByOrderId(orderId).orElse(null);
        if (state == null) {
            log.warn(SAGA_NOT_FOUND, orderId);
            return;
        }

        // Guard: only process if saga is IN_PROGRESS at INVENTORY_RESERVING step
        // Prevents duplicate/late responses (Kafka at-least-once) from triggering double payment
        if (state.getStatus() != OrderSagaState.SagaStatus.IN_PROGRESS ||
                state.getCurrentStep() != OrderSagaState.SagaStep.INVENTORY_RESERVING) {
            log.warn("Ignoring inventory response for order {} - current step: {}, status: {}",
                    orderId, state.getCurrentStep(), state.getStatus());
            return;
        }

        if (success) {
            handleInventoryReservationSuccess(orderId, productId, state);
        } else {
            handleInventoryReservationFailure(orderId, productId, reason, state);
        }
    }

    private void handleInventoryReservationSuccess(UUID orderId, String productId, OrderSagaState state) {
        // Reassign (not mutate in-place) to guarantee Hibernate dirty-checking
        // detects the JSONB change - in-place .add() may be missed by some versions.
        Set<String> ids = state.getReservedProductIds() != null
                ? new HashSet<>(state.getReservedProductIds())
                : new HashSet<>();
        ids.add(productId != null ? productId : "unknown");
        state.setReservedProductIds(ids);

        long reservedCount = state.getReservedProductIds().size();
        log.info("Inventory reserved for order: {}, product: {} ({}/{})",
                orderId, productId, reservedCount, state.getExpectedItemCount());

        if (state.allItemsReserved()) {
            log.info("All {} items reserved for order: {} - proceeding to payment",
                    state.getExpectedItemCount(), orderId);
            state.setInventoryReserved(true);
            state.setCurrentStep(OrderSagaState.SagaStep.INVENTORY_RESERVED);

            Order order = orderRepository.findById(orderId).orElse(null);
            if (order != null) {
                order.addStatusHistory(Order.OrderStatus.INVENTORY_RESERVED, "All inventory reserved");
                orderRepository.save(order);
                stepExecutor.requestPaymentProcessing(order, state);
            }
        }
        sagaStateRepository.save(state);
    }

    private void handleInventoryReservationFailure(UUID orderId, String productId, String reason, OrderSagaState state) {
        log.error("Inventory reservation failed for order: {}, product: {} - Reason: {}", orderId, productId, reason);
        state.setFailureReason("Inventory reservation failed for product " + productId + ": " + reason);

        if (state.getReservedProductIds() != null && !state.getReservedProductIds().isEmpty()) {
            state.setInventoryReserved(true);
        }
        sagaStateRepository.save(state);

        stepExecutor.compensate(orderId, "Inventory reservation failed for product " + productId + ": " + reason);
    }

    @Transactional
    public void onPaymentProcessed(UUID orderId, UUID paymentId, boolean success, String reason) {
        OrderSagaState state = sagaStateRepository.findByOrderId(orderId).orElse(null);
        if (state == null) {
            log.warn(SAGA_NOT_FOUND, orderId);
            return;
        }

        // Guard: only process if saga is IN_PROGRESS at PAYMENT_PROCESSING step
        if (state.getStatus() != OrderSagaState.SagaStatus.IN_PROGRESS ||
                state.getCurrentStep() != OrderSagaState.SagaStep.PAYMENT_PROCESSING) {
            log.warn("Ignoring payment response for order {} - current step: {}, status: {}",
                    orderId, state.getCurrentStep(), state.getStatus());
            return;
        }

        Order order = orderRepository.findById(orderId).orElse(null);
        if (order == null) {
            log.error("Order not found: {}", orderId);
            return;
        }

        if (success) {
            log.info("Payment processed successfully for order: {}", orderId);
            state.setPaymentProcessed(true);
            state.setCurrentStep(OrderSagaState.SagaStep.PAYMENT_PROCESSED);
            sagaStateRepository.save(state);

            order.setPaymentId(paymentId);

            // COD: payment is only confirmed when shipper collects cash
            // Online payments (VNPay, MoMo, Bank Transfer): mark as paid immediately
            boolean isCOD = "COD".equalsIgnoreCase(order.getPaymentMethod());
            if (!isCOD) {
                order.setPaidAt(java.time.Instant.now());
                order.addStatusHistory(Order.OrderStatus.PAID, "Payment confirmed");
            } else {
                order.addStatusHistory(Order.OrderStatus.PROCESSING, "COD order confirmed, awaiting delivery");
            }
            orderRepository.save(order);

            // Complete the saga
            stepExecutor.completeSaga(order, state);
        } else {
            log.error("Payment failed for order: {} - Reason: {}", orderId, reason);
            state.setFailureReason("Payment failed: " + reason);
            sagaStateRepository.save(state);

            stepExecutor.compensate(orderId, "Payment failed: " + reason);
        }
    }

    /**
     * Handle compensation ACK from inventory release response.
     */
    @Transactional
    public void onInventoryReleaseConfirmed(UUID orderId, boolean success) {
        OrderSagaState state = sagaStateRepository.findByOrderId(orderId).orElse(null);
        if (state == null || state.getStatus() != OrderSagaState.SagaStatus.COMPENSATING) {
            return;
        }

        state.setInventoryReleaseConfirmed(true);

        if (!success) {
            log.error("Inventory release FAILED for order: {} - manual intervention required", orderId);
        }

        checkCompensationComplete(state);
    }

    /**
     * Handle compensation ACK from payment refund response.
     */
    @Transactional
    public void onRefundConfirmed(UUID orderId, boolean success) {
        OrderSagaState state = sagaStateRepository.findByOrderId(orderId).orElse(null);
        if (state == null || state.getStatus() != OrderSagaState.SagaStatus.COMPENSATING) {
            return;
        }

        state.setRefundConfirmed(true);

        if (!success) {
            log.error("Payment refund FAILED for order: {} - manual intervention required", orderId);
        }

        checkCompensationComplete(state);
    }

    private void checkCompensationComplete(OrderSagaState state) {
        if (state.allCompensationsConfirmed()) {
            state.setCurrentStep(OrderSagaState.SagaStep.COMPENSATED);
            state.setStatus(OrderSagaState.SagaStatus.COMPENSATED);
            log.info("All compensations confirmed for order: {}", state.getOrderId());
        }
        sagaStateRepository.save(state);
    }

    public OrderSagaState getSagaState(UUID orderId) {
        return sagaStateRepository.findByOrderId(orderId).orElse(null);
    }
}
