package com.ecommerce.order.config;

import com.ecommerce.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Reconciles {@code order_number_seq} with the {@code orders} table on every
 * startup so generated order numbers can never collide with bulk-seeded or
 * imported orders.
 *
 * <p>Root cause this guards against: demo/seed data inserts orders with
 * explicit {@code order_number} values but does not advance the Postgres
 * sequence, leaving it behind the data. The next {@code nextval()} then
 * produces an already-used number → unique-constraint violation → HTTP 500 on
 * checkout. Running an idempotent {@code setval(GREATEST(seq, max))} at startup
 * makes the system self-heal after any reseed/restore without manual SQL.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OrderNumberSequenceInitializer implements ApplicationRunner {

    private final OrderRepository orderRepository;

    @Override
    public void run(ApplicationArguments args) {
        try {
            Long sequenceValue = orderRepository.resyncOrderNumberSequence();
            log.info("order_number_seq reconciled with orders table on startup; sequence now at {}",
                    sequenceValue);
        } catch (Exception ex) {
            // Non-fatal: never block service startup on this reconciliation.
            log.error("Failed to reconcile order_number_seq on startup", ex);
        }
    }
}
