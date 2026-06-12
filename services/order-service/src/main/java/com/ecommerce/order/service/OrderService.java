package com.ecommerce.order.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.event.base.EventTopics;
import com.ecommerce.order.client.ProductClient;
import com.ecommerce.event.dto.OrderCancelledEvent;
import com.ecommerce.event.dto.OrderCompletedEvent;
import com.ecommerce.event.dto.OrderItemEvent;
import com.ecommerce.order.mapper.OrderMapper;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.*;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import com.ecommerce.order.saga.OrderSagaState;
import com.ecommerce.order.saga.SagaStepExecutor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderMapper orderMapper;
    private final OrderSagaOrchestrator sagaOrchestrator;
    private final SagaStepExecutor stepExecutor;
    private final OutboxEventPublisher outboxEventPublisher;
    private final ProductClient productClient;

    @Transactional
    public OrderDto createOrder(UUID userId, CreateOrderRequest request) {
        log.info("Creating order for user: {}", userId);

        // Build order
        Order order = Order.builder()
                .orderNumber(generateOrderNumber())
                .userId(userId)
                .userEmail(request.getUserEmail())
                .status(Order.OrderStatus.PENDING)
                .shippingAddress(orderMapper.toEntity(request.getShippingAddress()))
                .billingAddress(request.getBillingAddress() != null
                        ? orderMapper.toEntity(request.getBillingAddress())
                        : orderMapper.toEntity(request.getShippingAddress()))
                .paymentMethod(request.getPaymentMethod())
                .notes(request.getNotes())
                .currency("VND")
                .discountAmount(BigDecimal.ZERO)
                .shippingAmount(BigDecimal.ZERO)
                .taxAmount(BigDecimal.ZERO)
                .build();

        // Add items - always validate product details from product-service (server-side price validation)
        for (CreateOrderItemRequest itemRequest : request.getItems()) {
            ProductClient.ProductInfo productInfo = productClient.getProduct(itemRequest.getProductId())
                    .orElseThrow(() -> new BusinessException(
                            "PRODUCT_NOT_FOUND",
                            "Product not found: " + itemRequest.getProductId(),
                            HttpStatus.BAD_REQUEST));

            // Always use server-side price (never trust client-side price)
            itemRequest.setUnitPrice(productInfo.getPrice());
            if (itemRequest.getProductName() == null) {
                itemRequest.setProductName(productInfo.getName());
            }
            if (itemRequest.getProductSku() == null) {
                itemRequest.setProductSku(productInfo.getSku());
            }
            if (itemRequest.getCategoryName() == null && productInfo.getCategoryName() != null) {
                itemRequest.setCategoryName(productInfo.getCategoryName());
            }
            if (itemRequest.getProductImageUrl() == null) {
                itemRequest.setProductImageUrl(productInfo.getPrimaryImageUrl());
            }

            OrderItem item = orderMapper.toEntity(itemRequest);
            item.calculateSubtotal();
            order.addItem(item);
        }

        // Calculate totals
        order.calculateTotals();

        // Add initial status history
        order.addStatusHistory(Order.OrderStatus.PENDING, "Order created");

        // Save order
        Order savedOrder = orderRepository.save(order);
        log.info("Order created: {}", savedOrder.getOrderNumber());

        // Start saga for order processing
        sagaOrchestrator.startSaga(savedOrder);

        return orderMapper.toDto(savedOrder);
    }

    @Transactional(readOnly = true)
    public OrderDto getOrderById(UUID userId, UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        verifyOwnership(order, userId);
        return orderMapper.toDto(order);
    }

    @Transactional(readOnly = true)
    public OrderDto getOrderByNumber(UUID userId, String orderNumber) {
        Order order = orderRepository.findByOrderNumber(orderNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "orderNumber", orderNumber));
        verifyOwnership(order, userId);
        return orderMapper.toDto(order);
    }

    @Transactional(readOnly = true)
    public Page<OrderDto> getUserOrders(UUID userId, Pageable pageable) {
        return orderRepository.findByUserId(userId, pageable).map(orderMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<OrderDto> getUserOrdersByStatus(UUID userId, Order.OrderStatus status, Pageable pageable) {
        return orderRepository.findByUserIdAndStatus(userId, status, pageable).map(orderMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<OrderDto> getOrdersByStatus(Order.OrderStatus status, Pageable pageable) {
        return orderRepository.findByStatus(status, pageable).map(orderMapper::toDto);
    }

    @Transactional
    public OrderDto cancelOrder(UUID userId, UUID orderId, String reason) {
        log.info("Cancelling order: {} - Reason: {}", orderId, reason);

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        verifyOwnership(order, userId);

        // Check if order can be cancelled
        if (!canBeCancelled(order.getStatus())) {
            throw new BusinessException("Order cannot be cancelled in status: " + order.getStatus());
        }

        // Start compensation in saga
        stepExecutor.compensate(orderId, reason);

        // Reload order after saga compensation
        order = orderRepository.findById(orderId).orElseThrow();

        return orderMapper.toDto(order);
    }

    @Transactional
    public OrderDto updateOrderStatus(UUID orderId, Order.OrderStatus newStatus, String comment) {
        log.info("Updating order {} status to: {}", orderId, newStatus);

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));

        order.addStatusHistory(newStatus, comment);

        // Set timestamps based on status
        switch (newStatus) {
            case SHIPPED -> order.setShippedAt(Instant.now());
            case DELIVERED -> order.setDeliveredAt(Instant.now());
            case COMPLETED -> {
                // Publish completed event with items for purchase verification
                List<OrderItemEvent> itemEvents = order.getItems().stream()
                        .map(item -> OrderItemEvent.builder()
                                .productId(item.getProductId().toString())
                                .productName(item.getProductName())
                                .productSku(item.getProductSku())
                                .quantity(item.getQuantity())
                                .unitPrice(item.getUnitPrice().toPlainString())
                                .build())
                        .toList();

                OrderCompletedEvent event = OrderCompletedEvent.builder()
                        .metadata(EventMetadataBuilder.build("OrderCompletedEvent", "order-service"))
                        .orderId(order.getId().toString())
                        .orderNumber(order.getOrderNumber())
                        .userId(order.getUserId().toString())
                        .totalAmount(order.getTotalAmount().toPlainString())
                        .completedAt(Instant.now())
                        .items(itemEvents)
                        .build();
                outboxEventPublisher.publish(EventTopics.ORDER_COMPLETED, order.getId().toString(), event);
            }
            case CANCELLED -> {
                order.setCancelledAt(Instant.now());
                order.setCancellationReason(comment);

                // Publish cancelled event
                OrderCancelledEvent event = OrderCancelledEvent.builder()
                        .metadata(EventMetadataBuilder.build("OrderCancelledEvent", "order-service"))
                        .orderId(order.getId().toString())
                        .orderNumber(order.getOrderNumber())
                        .userId(order.getUserId().toString())
                        .reason(comment)
                        .cancelledAt(Instant.now())
                        .build();
                outboxEventPublisher.publish(EventTopics.ORDER_CANCELLED, order.getId().toString(), event);
            }
        }

        Order updatedOrder = orderRepository.save(order);
        return orderMapper.toDto(updatedOrder);
    }

    @Transactional(readOnly = true)
    public OrderSagaState getSagaState(UUID orderId) {
        return sagaOrchestrator.getSagaState(orderId);
    }

    @Transactional(readOnly = true)
    public long getCompletedOrderCount(UUID userId) {
        return orderRepository.countCompletedOrdersByUser(userId);
    }

    @Transactional(readOnly = true)
    public BigDecimal getTotalSpent(UUID userId) {
        BigDecimal total = orderRepository.getTotalSpentByUser(userId);
        return total != null ? total : BigDecimal.ZERO;
    }

    /**
     * Verify that the order belongs to the given user.
     * Prevents IDOR (Insecure Direct Object Reference) — OWASP Broken Access Control.
     */
    private void verifyOwnership(Order order, UUID userId) {
        if (!order.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You do not have permission to access this order");
        }
    }

    private boolean canBeCancelled(Order.OrderStatus status) {
        return status == Order.OrderStatus.PENDING
                || status == Order.OrderStatus.PAYMENT_PENDING
                || status == Order.OrderStatus.PAID
                || status == Order.OrderStatus.INVENTORY_RESERVED
                || status == Order.OrderStatus.PROCESSING;
    }

    /**
     * Generate unique order number using database sequence.
     * Format: ORD-NNNNNN (e.g., ORD-000031)
     * Uses PostgreSQL sequence to ensure thread-safe, race-condition-free generation.
     */
    private String generateOrderNumber() {
        Long sequenceNumber = orderRepository.getNextOrderSequence();
        return String.format("ORD-%06d", sequenceNumber);
    }

}
