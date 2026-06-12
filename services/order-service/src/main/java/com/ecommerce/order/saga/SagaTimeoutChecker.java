package com.ecommerce.order.saga;

import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Scheduled job to check for timed-out saga steps.
 * If a saga step has been in progress for too long, retries the step
 * or triggers compensation after max retries.
 *
 * Retry strategy:
 * - Re-reads the Order entity from DB to get current order data
 * - Re-publishes the request for the timed-out step via orchestrator
 * - Increments retry counter and resets updatedAt
 * - After MAX_RETRIES, triggers full compensation (pre-pivot steps only)
 * - Post-pivot steps (PAYMENT_PROCESSED) retry indefinitely — NEVER compensate a paid order
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SagaTimeoutChecker {

    private static final int MAX_RETRIES = 3;

    @Value("${app.saga.timeout-minutes:15}")
    private long timeoutMinutes;

    private final SagaStateRepository sagaStateRepository;
    private final SagaStepExecutor stepExecutor;
    private final OrderRepository orderRepository;

    /**
     * Check for timed-out sagas every 5 minutes.
     * Uses JPA query instead of Redis SCAN — simpler and transactionally consistent.
     */
    @Scheduled(fixedRate = 300000) // 5 minutes
    public void checkTimeouts() {
        log.debug("Checking for timed-out sagas...");

        Instant cutoffTime = Instant.now().minus(Duration.ofMinutes(timeoutMinutes));

        List<OrderSagaState> timedOutSagas = sagaStateRepository.findByStatusInAndUpdatedAtBefore(
                List.of(OrderSagaState.SagaStatus.IN_PROGRESS, OrderSagaState.SagaStatus.COMPENSATING),
                cutoffTime
        );

        if (timedOutSagas.isEmpty()) {
            return;
        }

        log.info("Found {} timed-out sagas", timedOutSagas.size());

        for (OrderSagaState state : timedOutSagas) {
            try {
                handleTimeout(state);
            } catch (Exception e) {
                log.error("Error checking saga timeout for order: {}", state.getOrderId(), e);
            }
        }
    }

    private void handleTimeout(OrderSagaState state) {
        log.warn("Saga timeout detected for order: {} - Step: {} - Status: {} - Last update: {}",
                state.getOrderId(), state.getCurrentStep(), state.getStatus(), state.getUpdatedAt());

        // If compensation itself timed out, mark as FAILED (not COMPENSATED).
        // COMPENSATED = rollback confirmed successful, system consistent.
        // FAILED = compensation unconfirmed, system potentially inconsistent — needs manual review.
        if (state.getStatus() == OrderSagaState.SagaStatus.COMPENSATING) {
            log.error("ALERT: Compensation timed out for order: {} — marking FAILED (manual intervention required)",
                    state.getOrderId());
            state.setCurrentStep(OrderSagaState.SagaStep.FAILED);
            state.setStatus(OrderSagaState.SagaStatus.FAILED);
            sagaStateRepository.save(state);
            return;
        }

        // Post-pivot (PAYMENT_PROCESSED): payment already taken — NEVER compensate.
        // completeSaga() is a retryable transaction, guaranteed to eventually succeed.
        // If it keeps failing, keep retrying and alert for manual intervention.
        if (state.getCurrentStep() == OrderSagaState.SagaStep.PAYMENT_PROCESSED) {
            log.error("ALERT: Post-pivot step PAYMENT_PROCESSED keeps timing out for order: {} " +
                    "(retry #{}) — retrying indefinitely (NEVER compensate a paid order)",
                    state.getOrderId(), state.getRetryCount() + 1);
            retrySaga(state);
            return;
        }

        if (state.getRetryCount() >= MAX_RETRIES) {
            log.error("Max retries ({}) exceeded for order: {} — triggering compensation",
                    MAX_RETRIES, state.getOrderId());
            triggerCompensation(state, "Saga timeout after " + MAX_RETRIES + " retries at step " + state.getCurrentStep());
        } else {
            log.info("Retrying saga for order: {} — attempt {}/{}",
                    state.getOrderId(), state.getRetryCount() + 1, MAX_RETRIES);
            retrySaga(state);
        }
    }

    private void retrySaga(OrderSagaState state) {
        state.setRetryCount(state.getRetryCount() + 1);
        sagaStateRepository.save(state);

        // Re-read the order from DB to get current data for republishing
        Order order = orderRepository.findById(state.getOrderId()).orElse(null);
        if (order == null) {
            log.error("Order not found for retry: {} — triggering compensation", state.getOrderId());
            triggerCompensation(state, "Order not found during retry");
            return;
        }

        // Retry logic based on current step — re-publish the timed-out request
        // Note: PAYMENT_PROCESSED is a retryable transaction (after pivot point)
        // — must retry completeSaga, NEVER compensate a paid order
        switch (state.getCurrentStep()) {
            case INVENTORY_RESERVING -> {
                log.info("Retrying inventory reservation for order: {}", state.getOrderId());
                stepExecutor.requestInventoryReservation(order, state);
            }
            case PAYMENT_PROCESSING -> {
                log.info("Retrying payment processing for order: {}", state.getOrderId());
                stepExecutor.requestPaymentProcessing(order, state);
            }
            case PAYMENT_PROCESSED -> {
                log.info("Retrying completeSaga for order: {} (post-pivot retryable transaction)", state.getOrderId());
                stepExecutor.completeSaga(order, state);
            }
            default -> {
                log.warn("Cannot retry saga in step: {} for order: {}",
                        state.getCurrentStep(), state.getOrderId());
                triggerCompensation(state, "Cannot retry saga in step: " + state.getCurrentStep());
            }
        }
    }

    private void triggerCompensation(OrderSagaState state, String reason) {
        try {
            stepExecutor.compensate(state.getOrderId(), reason);
        } catch (Exception e) {
            log.error("Error triggering compensation for order: {}", state.getOrderId(), e);
        }
    }

}
