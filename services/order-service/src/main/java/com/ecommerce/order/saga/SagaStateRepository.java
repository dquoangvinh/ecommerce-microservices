package com.ecommerce.order.saga;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SagaStateRepository extends JpaRepository<OrderSagaState, UUID> {

    Optional<OrderSagaState> findByOrderId(UUID orderId);

    /**
     * Find timed-out sagas for SagaTimeoutChecker.
     * Returns sagas that are IN_PROGRESS or COMPENSATING and last updated before cutoff.
     */
    List<OrderSagaState> findByStatusInAndUpdatedAtBefore(
            List<OrderSagaState.SagaStatus> statuses, Instant cutoffTime);
}
