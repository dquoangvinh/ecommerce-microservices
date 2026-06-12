package com.ecommerce.order.saga;

import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.dto.OrderCancelledEvent;
import com.ecommerce.event.dto.OrderCreatedEvent;
import com.ecommerce.event.dto.OrderItemEvent;
import com.ecommerce.event.dto.saga.InventoryConfirmRequest;
import com.ecommerce.event.dto.saga.InventoryReleaseRequest;
import com.ecommerce.event.dto.saga.InventoryReservationRequest;
import com.ecommerce.event.dto.saga.PaymentProcessRequest;
import com.ecommerce.event.dto.saga.PaymentRefundRequest;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.model.entity.OrderItem;
import com.ecommerce.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Executes individual saga steps as separate Spring-managed transactional methods.
 * Extracted from OrderSagaOrchestrator to avoid @Transactional self-invocation
 * (Spring AOP proxy bypass), following the official Spring recommendation:
 * "consider factoring out affected methods to a separate delegate bean."
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SagaStepExecutor {

    private final OrderRepository orderRepository;
    private final OutboxEventPublisher outboxEventPublisher;
    private final SagaStateRepository sagaStateRepository;

    @Transactional
    public void requestInventoryReservation(Order order, OrderSagaState state) {
        log.info("Saga step: Requesting inventory reservation for order: {}", order.getOrderNumber());

        state.setCurrentStep(OrderSagaState.SagaStep.INVENTORY_RESERVING);
        sagaStateRepository.save(state);

        for (OrderItem item : order.getItems()) {
            InventoryReservationRequest request = InventoryReservationRequest.builder()
                    .orderId(order.getId().toString())
                    .productId(item.getProductId().toString())
                    .quantity(item.getQuantity())
                    .build();
            outboxEventPublisher.publish(EventTopics.INVENTORY_RESERVE_REQUEST, order.getId().toString(), request);
        }
    }

    @Transactional
    public void requestPaymentProcessing(Order order, OrderSagaState state) {
        log.info("Saga step: Requesting payment processing for order: {}", order.getOrderNumber());

        state.setCurrentStep(OrderSagaState.SagaStep.PAYMENT_PROCESSING);
        sagaStateRepository.save(state);

        order.addStatusHistory(Order.OrderStatus.PAYMENT_PENDING, "Payment processing initiated");
        orderRepository.save(order);

        PaymentProcessRequest request = PaymentProcessRequest.builder()
                .orderId(order.getId().toString())
                .userId(order.getUserId().toString())
                .amount(order.getTotalAmount().toPlainString())
                .currency(order.getCurrency())
                .method(order.getPaymentMethod())
                .build();
        outboxEventPublisher.publish(EventTopics.PAYMENT_PROCESS_REQUEST, order.getId().toString(), request);
    }

    @Transactional
    public void completeSaga(Order order, OrderSagaState state) {
        log.info("Completing saga for order: {}", order.getOrderNumber());

        state.setCurrentStep(OrderSagaState.SagaStep.COMPLETED);
        state.setStatus(OrderSagaState.SagaStatus.COMPLETED);
        sagaStateRepository.save(state);

        order.addStatusHistory(Order.OrderStatus.PROCESSING, "Order is being processed");
        orderRepository.save(order);

        InventoryConfirmRequest confirmRequest = InventoryConfirmRequest.builder()
                .orderId(order.getId().toString())
                .build();
        outboxEventPublisher.publish(EventTopics.INVENTORY_CONFIRM_REQUEST, order.getId().toString(), confirmRequest);

        OrderCreatedEvent event = OrderCreatedEvent.builder()
                .metadata(EventMetadataBuilder.build("OrderCreatedEvent", "order-service"))
                .orderId(order.getId().toString())
                .orderNumber(order.getOrderNumber())
                .userId(order.getUserId().toString())
                .userEmail(order.getUserEmail())
                .totalAmount(order.getTotalAmount().toPlainString())
                .currency(order.getCurrency())
                .paymentMethod(order.getPaymentMethod())
                .items(order.getItems().stream()
                        .map(item -> OrderItemEvent.builder()
                                .productId(item.getProductId().toString())
                                .productName(item.getProductName())
                                .productSku(item.getProductSku())
                                .quantity(item.getQuantity())
                                .unitPrice(item.getUnitPrice().toPlainString())
                                .build())
                        .toList())
                .build();
        outboxEventPublisher.publish(EventTopics.ORDER_CREATED, order.getId().toString(), event);

        log.info("Saga completed successfully for order: {}", order.getOrderNumber());
    }

    @Transactional
    public void compensate(UUID orderId, String reason) {
        log.info("Starting compensation for order: {} - Reason: {}", orderId, reason);

        OrderSagaState state = sagaStateRepository.findByOrderId(orderId).orElse(null);
        if (state == null) {
            log.warn("Saga state not found for order: {}", orderId);
            return;
        }

        if (state.getStatus() == OrderSagaState.SagaStatus.COMPENSATING ||
                state.getStatus() == OrderSagaState.SagaStatus.COMPENSATED ||
                state.getStatus() == OrderSagaState.SagaStatus.FAILED) {
            log.warn("Compensation already in progress/completed/failed for order: {}", orderId);
            return;
        }

        state.setCurrentStep(OrderSagaState.SagaStep.COMPENSATING);
        state.setStatus(OrderSagaState.SagaStatus.COMPENSATING);

        requestCompensationSteps(orderId, reason, state);

        Order order = orderRepository.findById(orderId).orElse(null);
        if (order != null) {
            order.setCancelledAt(Instant.now());
            order.setCancellationReason(reason);
            order.addStatusHistory(Order.OrderStatus.FAILED, reason);
            orderRepository.save(order);

            OrderCancelledEvent event = OrderCancelledEvent.builder()
                    .metadata(EventMetadataBuilder.build("OrderCancelledEvent", "order-service"))
                    .orderId(orderId.toString())
                    .orderNumber(order.getOrderNumber())
                    .userId(order.getUserId().toString())
                    .userEmail(order.getUserEmail())
                    .reason(reason)
                    .cancelledAt(Instant.now())
                    .build();
            outboxEventPublisher.publish(EventTopics.ORDER_CANCELLED, orderId.toString(), event);
        }

        if (state.allCompensationsConfirmed()) {
            state.setCurrentStep(OrderSagaState.SagaStep.COMPENSATED);
            state.setStatus(OrderSagaState.SagaStatus.COMPENSATED);
            log.info("Compensation completed (no async steps) for order: {}", orderId);
        } else {
            log.info("Compensation initiated for order: {}, waiting for async ACKs (release={}, refund={})",
                    orderId, !state.isInventoryReleaseConfirmed(), !state.isRefundConfirmed());
        }

        sagaStateRepository.save(state);
    }

    private void requestCompensationSteps(UUID orderId, String reason, OrderSagaState state) {
        if (state.isInventoryReserved()) {
            log.info("Compensating: Releasing inventory for order: {}", orderId);
            InventoryReleaseRequest releaseRequest = InventoryReleaseRequest.builder()
                    .orderId(orderId.toString())
                    .reason(reason)
                    .build();
            outboxEventPublisher.publish(EventTopics.INVENTORY_RELEASE_REQUEST, orderId.toString(), releaseRequest);
        } else {
            state.setInventoryReleaseConfirmed(true);
        }

        if (state.isPaymentProcessed()) {
            log.info("Compensating: Requesting refund for order: {}", orderId);
            PaymentRefundRequest refundRequest = PaymentRefundRequest.builder()
                    .orderId(orderId.toString())
                    .reason(reason)
                    .build();
            outboxEventPublisher.publish(EventTopics.PAYMENT_REFUND_REQUEST, orderId.toString(), refundRequest);
        } else {
            state.setRefundConfirmed(true);
        }
    }
}
