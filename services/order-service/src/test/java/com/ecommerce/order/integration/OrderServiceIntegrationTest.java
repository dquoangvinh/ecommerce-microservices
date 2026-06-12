package com.ecommerce.order.integration;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import com.ecommerce.order.saga.OrderSagaState;
import com.ecommerce.order.service.OrderService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

@DisplayName("OrderService Integration Tests")
class OrderServiceIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private OrderService orderService;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderSagaOrchestrator sagaOrchestrator;

    private UUID userId;
    private CreateOrderRequest createOrderRequest;

    @BeforeEach
    void setUp() {
        orderRepository.deleteAll();
        userId = UUID.randomUUID();

        // Setup create order request
        AddressDto shippingAddress = AddressDto.builder()
                .fullName("Integration Test User")
                .phone("0123456789")
                .addressLine1("123 Integration Street")
                .city("Ho Chi Minh")
                .country("Vietnam")
                .build();

        CreateOrderItemRequest item1 = CreateOrderItemRequest.builder()
                .productId(UUID.randomUUID())
                .quantity(2)
                .productName("Test Product 1")
                .productSku("SKU-INT-001")
                .unitPrice(new BigDecimal("150000"))
                .build();

        CreateOrderItemRequest item2 = CreateOrderItemRequest.builder()
                .productId(UUID.randomUUID())
                .quantity(1)
                .productName("Test Product 2")
                .productSku("SKU-INT-002")
                .unitPrice(new BigDecimal("200000"))
                .build();

        createOrderRequest = CreateOrderRequest.builder()
                .items(List.of(item1, item2))
                .shippingAddress(shippingAddress)
                .paymentMethod("CREDIT_CARD")
                .notes("Integration test order")
                .build();
    }

    @Nested
    @DisplayName("Create Order Integration Tests")
    class CreateOrderIntegrationTests {

        @Test
        @DisplayName("Should create order and persist to database")
        @Transactional
        void createOrder_PersistsToDatabase() {
            // Act
            OrderDto result = orderService.createOrder(userId, createOrderRequest);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getId()).isNotNull();
            assertThat(result.getOrderNumber()).startsWith("ORD-");
            assertThat(result.getUserId()).isEqualTo(userId);
            assertThat(result.getStatus()).isEqualTo(Order.OrderStatus.PENDING);

            // Verify in database
            Order savedOrder = orderRepository.findById(result.getId()).orElseThrow();
            assertThat(savedOrder.getOrderNumber()).isEqualTo(result.getOrderNumber());
            assertThat(savedOrder.getItems()).hasSize(2);
            assertThat(savedOrder.getStatusHistory()).hasSize(1);
        }

        @Test
        @DisplayName("Should calculate totals correctly")
        @Transactional
        void createOrder_CalculatesTotalsCorrectly() {
            // Act
            OrderDto result = orderService.createOrder(userId, createOrderRequest);

            // Assert
            // Item 1: 150000 * 2 = 300000
            // Item 2: 200000 * 1 = 200000
            // Total: 500000
            assertThat(result.getSubtotal()).isEqualByComparingTo(new BigDecimal("500000"));
            assertThat(result.getTotalAmount()).isEqualByComparingTo(new BigDecimal("500000"));
        }

        @Test
        @DisplayName("Should generate unique order numbers")
        @Transactional
        void createOrder_GeneratesUniqueOrderNumbers() {
            // Act
            OrderDto order1 = orderService.createOrder(userId, createOrderRequest);
            OrderDto order2 = orderService.createOrder(userId, createOrderRequest);
            OrderDto order3 = orderService.createOrder(userId, createOrderRequest);

            // Assert
            assertThat(order1.getOrderNumber())
                    .isNotEqualTo(order2.getOrderNumber())
                    .isNotEqualTo(order3.getOrderNumber());
            assertThat(order2.getOrderNumber()).isNotEqualTo(order3.getOrderNumber());
        }

        @Test
        @DisplayName("Should start saga for created order")
        @Transactional
        void createOrder_StartsSaga() {
            // Act
            OrderDto result = orderService.createOrder(userId, createOrderRequest);

            // Assert
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(result.getId());
            assertThat(sagaState).isNotNull();
            assertThat(sagaState.getOrderId()).isEqualTo(result.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.IN_PROGRESS);
        }
    }

    @Nested
    @DisplayName("Get Order Integration Tests")
    class GetOrderIntegrationTests {

        private OrderDto createdOrder;

        @BeforeEach
        void createOrder() {
            createdOrder = orderService.createOrder(userId, createOrderRequest);
        }

        @Test
        @DisplayName("Should get order by ID with all details")
        @Transactional
        void getOrderById_ReturnsFullDetails() {
            // Act
            OrderDto result = orderService.getOrderById(createdOrder.getId());

            // Assert
            assertThat(result.getId()).isEqualTo(createdOrder.getId());
            assertThat(result.getOrderNumber()).isEqualTo(createdOrder.getOrderNumber());
            assertThat(result.getUserId()).isEqualTo(userId);
            assertThat(result.getItems()).hasSize(2);
            assertThat(result.getNotes()).isEqualTo("Integration test order");
        }

        @Test
        @DisplayName("Should get order by order number")
        @Transactional
        void getOrderByNumber_Success() {
            // Act
            OrderDto result = orderService.getOrderByNumber(createdOrder.getOrderNumber());

            // Assert
            assertThat(result.getId()).isEqualTo(createdOrder.getId());
        }

        @Test
        @DisplayName("Should throw exception when order not found")
        void getOrderById_NotFound_ThrowsException() {
            // Arrange
            UUID nonExistentId = UUID.randomUUID();

            // Act & Assert
            assertThatThrownBy(() -> orderService.getOrderById(nonExistentId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Order");
        }
    }

    @Nested
    @DisplayName("Get User Orders Integration Tests")
    class GetUserOrdersIntegrationTests {

        @BeforeEach
        void createMultipleOrders() {
            // Create 5 orders for the user
            for (int i = 0; i < 5; i++) {
                orderService.createOrder(userId, createOrderRequest);
            }

            // Create orders for different user
            UUID otherUserId = UUID.randomUUID();
            for (int i = 0; i < 3; i++) {
                orderService.createOrder(otherUserId, createOrderRequest);
            }
        }

        @Test
        @DisplayName("Should get paginated orders for user")
        void getUserOrders_ReturnsPaginated() {
            // Act
            Page<OrderDto> result = orderService.getUserOrders(userId, PageRequest.of(0, 3));

            // Assert
            assertThat(result.getContent()).hasSize(3);
            assertThat(result.getTotalElements()).isEqualTo(5);
            assertThat(result.getTotalPages()).isEqualTo(2);
        }

        @Test
        @DisplayName("Should only return orders for specific user")
        void getUserOrders_OnlyUserOrders() {
            // Act
            Page<OrderDto> result = orderService.getUserOrders(userId, PageRequest.of(0, 10));

            // Assert
            assertThat(result.getContent()).hasSize(5);
            assertThat(result.getContent())
                    .allMatch(order -> order.getUserId().equals(userId));
        }
    }

    @Nested
    @DisplayName("Cancel Order Integration Tests")
    class CancelOrderIntegrationTests {

        private OrderDto createdOrder;

        @BeforeEach
        void createOrder() {
            createdOrder = orderService.createOrder(userId, createOrderRequest);
        }

        @Test
        @DisplayName("Should cancel pending order successfully")
        @Transactional
        void cancelOrder_PendingStatus_Success() {
            // Act
            OrderDto result = orderService.cancelOrder(createdOrder.getId(), "Customer requested cancellation");

            // Assert - saga state should be compensated
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(createdOrder.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);

            // Verify order in database
            Order cancelledOrder = orderRepository.findById(createdOrder.getId()).orElseThrow();
            assertThat(cancelledOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
            assertThat(cancelledOrder.getCancellationReason()).contains("Customer requested");
        }

        @Test
        @DisplayName("Should throw exception when cancelling shipped order")
        @Transactional
        void cancelOrder_ShippedStatus_ThrowsException() {
            // Arrange - simulate order being shipped
            Order order = orderRepository.findById(createdOrder.getId()).orElseThrow();
            order.addStatusHistory(Order.OrderStatus.SHIPPED, "Shipped");
            orderRepository.save(order);

            // Act & Assert
            assertThatThrownBy(() -> orderService.cancelOrder(createdOrder.getId(), "Too late"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("cannot be cancelled");
        }
    }

    @Nested
    @DisplayName("Update Order Status Integration Tests")
    class UpdateOrderStatusIntegrationTests {

        private OrderDto createdOrder;

        @BeforeEach
        void createOrder() {
            createdOrder = orderService.createOrder(userId, createOrderRequest);
        }

        @Test
        @DisplayName("Should update status to SHIPPED and set timestamp")
        @Transactional
        void updateOrderStatus_ToShipped() {
            // Act
            OrderDto result = orderService.updateOrderStatus(
                    createdOrder.getId(),
                    Order.OrderStatus.SHIPPED,
                    "Shipped via express"
            );

            // Assert
            assertThat(result.getStatus()).isEqualTo(Order.OrderStatus.SHIPPED);

            Order order = orderRepository.findById(createdOrder.getId()).orElseThrow();
            assertThat(order.getShippedAt()).isNotNull();
            assertThat(order.getStatusHistory())
                    .anyMatch(h -> h.getNewStatus() == Order.OrderStatus.SHIPPED);
        }

        @Test
        @DisplayName("Should add status history entry on each update")
        @Transactional
        void updateOrderStatus_AddsHistoryEntries() {
            // Act
            orderService.updateOrderStatus(createdOrder.getId(), Order.OrderStatus.PROCESSING, "Processing started");
            orderService.updateOrderStatus(createdOrder.getId(), Order.OrderStatus.SHIPPED, "Shipped");
            orderService.updateOrderStatus(createdOrder.getId(), Order.OrderStatus.DELIVERED, "Delivered");

            // Assert
            Order order = orderRepository.findById(createdOrder.getId()).orElseThrow();
            // Initial PENDING + 3 updates = 4 history entries
            assertThat(order.getStatusHistory()).hasSizeGreaterThanOrEqualTo(4);
        }
    }

    @Nested
    @DisplayName("Order Statistics Integration Tests")
    class OrderStatisticsIntegrationTests {

        @BeforeEach
        void createCompletedOrders() {
            // Create and complete 3 orders
            for (int i = 0; i < 3; i++) {
                OrderDto order = orderService.createOrder(userId, createOrderRequest);

                // Simulate saga completion
                sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
                sagaOrchestrator.onPaymentProcessed(order.getId(), UUID.randomUUID(), true, null);

                // Mark as completed
                orderService.updateOrderStatus(order.getId(), Order.OrderStatus.COMPLETED, "Completed");
            }

            // Create a pending order (should not be counted)
            orderService.createOrder(userId, createOrderRequest);
        }

        @Test
        @DisplayName("Should return correct completed order count")
        void getCompletedOrderCount_ReturnsCorrectCount() {
            // Act
            long count = orderService.getCompletedOrderCount(userId);

            // Assert
            assertThat(count).isEqualTo(3);
        }

        @Test
        @DisplayName("Should return correct total spent")
        void getTotalSpent_ReturnsCorrectAmount() {
            // Act
            BigDecimal totalSpent = orderService.getTotalSpent(userId);

            // Assert
            // Each order is 500000 VND, 3 completed orders = 1500000
            assertThat(totalSpent).isEqualByComparingTo(new BigDecimal("1500000"));
        }

        @Test
        @DisplayName("Should return zero for user with no completed orders")
        void getTotalSpent_NoCompletedOrders_ReturnsZero() {
            // Arrange
            UUID newUserId = UUID.randomUUID();

            // Act
            BigDecimal totalSpent = orderService.getTotalSpent(newUserId);

            // Assert
            assertThat(totalSpent).isEqualByComparingTo(BigDecimal.ZERO);
        }
    }

    @Nested
    @DisplayName("Saga State Integration Tests")
    class SagaStateIntegrationTests {

        private OrderDto createdOrder;

        @BeforeEach
        void createOrder() {
            createdOrder = orderService.createOrder(userId, createOrderRequest);
        }

        @Test
        @DisplayName("Should retrieve saga state for order")
        void getSagaState_ReturnsState() {
            // Act
            OrderSagaState state = orderService.getSagaState(createdOrder.getId());

            // Assert
            assertThat(state).isNotNull();
            assertThat(state.getOrderId()).isEqualTo(createdOrder.getId());
            assertThat(state.getOrderNumber()).isEqualTo(createdOrder.getOrderNumber());
        }

        @Test
        @DisplayName("Should return null for non-existent saga")
        void getSagaState_NotFound_ReturnsNull() {
            // Arrange
            UUID nonExistentId = UUID.randomUUID();

            // Act
            OrderSagaState state = orderService.getSagaState(nonExistentId);

            // Assert
            assertThat(state).isNull();
        }
    }
}
