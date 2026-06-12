package com.ecommerce.order.integration;

import com.ecommerce.order.event.consumer.SagaEventConsumer;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import com.ecommerce.order.saga.OrderSagaState;
import com.ecommerce.order.service.OrderService;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.support.serializer.JacksonJsonDeserializer;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;

/**
 * Cross-service integration tests for the complete checkout flow.
 *
 * Phase 15: Production Readiness - Cross-Service Integration Tests
 *
 * These tests verify the complete checkout flow:
 * - Order creation → Saga start
 * - Inventory reservation (simulated)
 * - Payment processing (simulated)
 * - Order completion/failure
 * - Event publishing across services
 *
 * Note: This test simulates the cross-service communication by directly
 * calling the saga orchestrator methods that would normally be triggered
 * by Kafka events from other services.
 *
 * @see <a href="docs/CHECKOUT_TESTING_PHASE2_ROADMAP.md">Phase 15 Documentation</a>
 */
@DisplayName("Checkout Flow Cross-Service Integration Tests")
class CheckoutFlowIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private OrderService orderService;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderSagaOrchestrator sagaOrchestrator;

    @Autowired
    private SagaEventConsumer sagaEventConsumer;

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
                .paymentMethod("VNPAY")
                .notes("Cross-service integration test order")
                .build();
    }

    @Nested
    @DisplayName("Happy Path - Complete Checkout Flow")
    class HappyPathTests {

        @Test
        @DisplayName("Should complete full checkout flow: Order → Inventory → Payment → Completion")
        @Transactional
        void completeCheckoutFlow_Success() {
            // Step 1: Create order (simulates frontend checkout submission)
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Assert: Order created with PENDING status
            assertThat(order.getStatus()).isEqualTo(Order.OrderStatus.PENDING);
            assertThat(order.getOrderNumber()).startsWith("ORD-");

            // Assert: Saga started
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(order.getId());
            assertThat(sagaState).isNotNull();
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.IN_PROGRESS);

            // Step 2: Simulate inventory service response (inventory reserved)
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);

            // Assert: Order status updated to INVENTORY_RESERVED
            Order updatedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAYMENT_PENDING);

            // Step 3: Simulate payment service response (payment successful)
            UUID paymentId = UUID.randomUUID();
            sagaOrchestrator.onPaymentProcessed(order.getId(), paymentId, true, null);

            // Assert: Order status updated to PAID
            updatedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAID);
            assertThat(updatedOrder.getPaymentId()).isEqualTo(paymentId);
            assertThat(updatedOrder.getPaidAt()).isNotNull();

            // Assert: Saga completed
            sagaState = sagaOrchestrator.getSagaState(order.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPLETED);
        }

        @Test
        @DisplayName("Should handle COD payment flow (no online payment)")
        @Transactional
        void codPaymentFlow_Success() {
            // Modify request for COD
            CreateOrderRequest codRequest = CreateOrderRequest.builder()
                    .items(createOrderRequest.getItems())
                    .shippingAddress(createOrderRequest.getShippingAddress())
                    .paymentMethod("COD")
                    .notes("COD order")
                    .build();

            // Step 1: Create order
            OrderDto order = orderService.createOrder(userId, codRequest);

            // Step 2: Simulate inventory reserved
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);

            // Step 3: For COD, payment is processed immediately with no actual payment
            UUID paymentId = UUID.randomUUID();
            sagaOrchestrator.onPaymentProcessed(order.getId(), paymentId, true, null);

            // Assert: Order completed
            Order updatedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAID);

            // Step 4: Simulate shipping and delivery
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.PROCESSING, "Preparing for shipment");
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.SHIPPED, "Shipped");
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.DELIVERED, "Delivered");
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.COMPLETED, "Completed");

            // Assert: Final state
            updatedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.COMPLETED);
            assertThat(updatedOrder.getDeliveredAt()).isNotNull();
        }

        @Test
        @DisplayName("Should track complete status history throughout flow")
        @Transactional
        void completeFlow_TracksStatusHistory() {
            // Create order
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Simulate full flow
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
            sagaOrchestrator.onPaymentProcessed(order.getId(), UUID.randomUUID(), true, null);

            // Update through all statuses
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.PROCESSING, "Processing");
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.SHIPPED, "Shipped");
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.DELIVERED, "Delivered");
            orderService.updateOrderStatus(order.getId(), Order.OrderStatus.COMPLETED, "Completed");

            // Assert: Status history contains all transitions
            Order finalOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(finalOrder.getStatusHistory()).hasSizeGreaterThanOrEqualTo(5);

            // Verify key statuses are in history
            List<Order.OrderStatus> historyStatuses = finalOrder.getStatusHistory().stream()
                    .map(h -> h.getNewStatus())
                    .toList();

            assertThat(historyStatuses).contains(
                    Order.OrderStatus.PENDING,
                    Order.OrderStatus.PAID,
                    Order.OrderStatus.SHIPPED,
                    Order.OrderStatus.COMPLETED
            );
        }
    }

    @Nested
    @DisplayName("Failure Scenarios - Compensation Flow")
    class FailureScenarioTests {

        @Test
        @DisplayName("Should compensate when inventory reservation fails")
        @Transactional
        void inventoryReservationFailed_Compensates() {
            // Step 1: Create order
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Step 2: Simulate inventory failure (out of stock)
            sagaOrchestrator.onInventoryReserved(order.getId(), false, "Insufficient stock for SKU-INT-001");

            // Assert: Order status is FAILED
            Order failedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(failedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
            assertThat(failedOrder.getCancellationReason()).contains("Insufficient stock");

            // Assert: Saga compensated
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(order.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
        }

        @Test
        @DisplayName("Should compensate when payment fails")
        @Transactional
        void paymentFailed_Compensates() {
            // Step 1: Create order
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Step 2: Inventory reserved successfully
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);

            // Step 3: Payment fails
            sagaOrchestrator.onPaymentProcessed(order.getId(), null, false, "Payment declined - insufficient funds");

            // Assert: Order status is FAILED
            Order failedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(failedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
            assertThat(failedOrder.getCancellationReason()).contains("insufficient funds");

            // Assert: Saga compensated
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(order.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
        }

        @Test
        @DisplayName("Should handle user cancellation during checkout")
        @Transactional
        void userCancellation_DuringCheckout() {
            // Step 1: Create order
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Step 2: User cancels before payment
            orderService.cancelOrder(order.getId(), "User changed mind");

            // Assert: Order is failed/cancelled
            Order cancelledOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(cancelledOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
            assertThat(cancelledOrder.getCancellationReason()).contains("User changed mind");

            // Assert: Saga compensated
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(order.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
        }

        @Test
        @DisplayName("Should handle multiple compensation scenarios")
        @Transactional
        void multipleFailedOrders_AllCompensated() {
            // Create multiple orders
            List<UUID> orderIds = new ArrayList<>();
            for (int i = 0; i < 5; i++) {
                OrderDto order = orderService.createOrder(UUID.randomUUID(), createOrderRequest);
                orderIds.add(order.getId());
            }

            // Fail them at different stages
            // Order 0: Inventory fails
            sagaOrchestrator.onInventoryReserved(orderIds.get(0), false, "Out of stock");

            // Order 1: Payment fails
            sagaOrchestrator.onInventoryReserved(orderIds.get(1), true, null);
            sagaOrchestrator.onPaymentProcessed(orderIds.get(1), null, false, "Card declined");

            // Order 2: User cancels
            orderService.cancelOrder(orderIds.get(2), "Cancelled");

            // Order 3,4: Complete successfully
            sagaOrchestrator.onInventoryReserved(orderIds.get(3), true, null);
            sagaOrchestrator.onPaymentProcessed(orderIds.get(3), UUID.randomUUID(), true, null);
            sagaOrchestrator.onInventoryReserved(orderIds.get(4), true, null);
            sagaOrchestrator.onPaymentProcessed(orderIds.get(4), UUID.randomUUID(), true, null);

            // Assert: 3 failed, 2 paid
            long failedCount = orderIds.stream()
                    .map(id -> orderRepository.findById(id).orElseThrow())
                    .filter(o -> o.getStatus() == Order.OrderStatus.FAILED)
                    .count();

            long paidCount = orderIds.stream()
                    .map(id -> orderRepository.findById(id).orElseThrow())
                    .filter(o -> o.getStatus() == Order.OrderStatus.PAID)
                    .count();

            assertThat(failedCount).isEqualTo(3);
            assertThat(paidCount).isEqualTo(2);
        }
    }

    @Nested
    @DisplayName("Idempotency Tests")
    class IdempotencyTests {

        @Test
        @DisplayName("Should handle duplicate inventory reserved events idempotently")
        @Transactional
        void duplicateInventoryReserved_Idempotent() {
            // Create order
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Send inventory reserved event multiple times
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);

            // Assert: Order status should be PAYMENT_PENDING (not corrupted)
            Order updatedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAYMENT_PENDING);
        }

        @Test
        @DisplayName("Should handle duplicate payment processed events idempotently")
        @Transactional
        void duplicatePaymentProcessed_Idempotent() {
            // Create order and reserve inventory
            OrderDto order = orderService.createOrder(userId, createOrderRequest);
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);

            UUID paymentId = UUID.randomUUID();

            // Send payment processed event multiple times
            sagaOrchestrator.onPaymentProcessed(order.getId(), paymentId, true, null);
            sagaOrchestrator.onPaymentProcessed(order.getId(), paymentId, true, null);
            sagaOrchestrator.onPaymentProcessed(order.getId(), paymentId, true, null);

            // Assert: Order status should be PAID (not corrupted)
            Order updatedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAID);

            // Assert: Saga completed (not stuck)
            OrderSagaState sagaState = sagaOrchestrator.getSagaState(order.getId());
            assertThat(sagaState.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPLETED);
        }

        @Test
        @DisplayName("Should not process success event after failure")
        @Transactional
        void successAfterFailure_Rejected() {
            // Create order
            OrderDto order = orderService.createOrder(userId, createOrderRequest);

            // Fail the order first
            sagaOrchestrator.onInventoryReserved(order.getId(), false, "Out of stock");

            // Try to send success event (should be ignored)
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);

            // Assert: Order should still be FAILED
            Order failedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(failedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
        }
    }

    @Nested
    @DisplayName("Edge Case Tests")
    class EdgeCaseTests {

        @Test
        @DisplayName("Should handle order with single item")
        @Transactional
        void singleItemOrder_Success() {
            CreateOrderItemRequest singleItem = CreateOrderItemRequest.builder()
                    .productId(UUID.randomUUID())
                    .quantity(1)
                    .productName("Single Product")
                    .productSku("SKU-SINGLE")
                    .unitPrice(new BigDecimal("100000"))
                    .build();

            CreateOrderRequest singleItemRequest = CreateOrderRequest.builder()
                    .items(List.of(singleItem))
                    .shippingAddress(createOrderRequest.getShippingAddress())
                    .paymentMethod("VNPAY")
                    .build();

            // Create and complete order
            OrderDto order = orderService.createOrder(userId, singleItemRequest);
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
            sagaOrchestrator.onPaymentProcessed(order.getId(), UUID.randomUUID(), true, null);

            // Assert
            Order completedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(completedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAID);
            assertThat(completedOrder.getItems()).hasSize(1);
            assertThat(completedOrder.getTotalAmount()).isEqualByComparingTo(new BigDecimal("100000"));
        }

        @Test
        @DisplayName("Should handle order with maximum items")
        @Transactional
        void maxItemsOrder_Success() {
            // Create order with many items
            List<CreateOrderItemRequest> items = new ArrayList<>();
            for (int i = 0; i < 20; i++) {
                items.add(CreateOrderItemRequest.builder()
                        .productId(UUID.randomUUID())
                        .quantity(1)
                        .productName("Product " + i)
                        .productSku("SKU-" + i)
                        .unitPrice(new BigDecimal("10000"))
                        .build());
            }

            CreateOrderRequest manyItemsRequest = CreateOrderRequest.builder()
                    .items(items)
                    .shippingAddress(createOrderRequest.getShippingAddress())
                    .paymentMethod("COD")
                    .build();

            // Create and complete order
            OrderDto order = orderService.createOrder(userId, manyItemsRequest);
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
            sagaOrchestrator.onPaymentProcessed(order.getId(), UUID.randomUUID(), true, null);

            // Assert
            Order completedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(completedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAID);
            assertThat(completedOrder.getItems()).hasSize(20);
            // 20 items * 10000 VND = 200000 VND
            assertThat(completedOrder.getTotalAmount()).isEqualByComparingTo(new BigDecimal("200000"));
        }

        @Test
        @DisplayName("Should handle large order amount")
        @Transactional
        void largeAmountOrder_Success() {
            CreateOrderItemRequest expensiveItem = CreateOrderItemRequest.builder()
                    .productId(UUID.randomUUID())
                    .quantity(10)
                    .productName("Expensive Product")
                    .productSku("SKU-EXPENSIVE")
                    .unitPrice(new BigDecimal("99999999")) // ~100 million VND
                    .build();

            CreateOrderRequest largeAmountRequest = CreateOrderRequest.builder()
                    .items(List.of(expensiveItem))
                    .shippingAddress(createOrderRequest.getShippingAddress())
                    .paymentMethod("BANK_TRANSFER")
                    .build();

            // Create order
            OrderDto order = orderService.createOrder(userId, largeAmountRequest);

            // Assert: Order created with correct amount
            assertThat(order.getTotalAmount()).isEqualByComparingTo(new BigDecimal("999999990"));

            // Complete flow
            sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
            sagaOrchestrator.onPaymentProcessed(order.getId(), UUID.randomUUID(), true, null);

            Order completedOrder = orderRepository.findById(order.getId()).orElseThrow();
            assertThat(completedOrder.getStatus()).isEqualTo(Order.OrderStatus.PAID);
        }
    }

    @Nested
    @DisplayName("Statistics Verification Tests")
    class StatisticsVerificationTests {

        @Test
        @DisplayName("Should correctly track completed orders and total spent after checkout flow")
        @Transactional
        void statisticsAfterCheckoutFlow() {
            // Create and complete 3 orders
            for (int i = 0; i < 3; i++) {
                OrderDto order = orderService.createOrder(userId, createOrderRequest);
                sagaOrchestrator.onInventoryReserved(order.getId(), true, null);
                sagaOrchestrator.onPaymentProcessed(order.getId(), UUID.randomUUID(), true, null);
                orderService.updateOrderStatus(order.getId(), Order.OrderStatus.COMPLETED, "Completed");
            }

            // Create 1 failed order
            OrderDto failedOrder = orderService.createOrder(userId, createOrderRequest);
            sagaOrchestrator.onInventoryReserved(failedOrder.getId(), false, "Out of stock");

            // Assert statistics
            long completedCount = orderService.getCompletedOrderCount(userId);
            BigDecimal totalSpent = orderService.getTotalSpent(userId);

            assertThat(completedCount).isEqualTo(3);
            // Each order is 500000 VND (2*150000 + 1*200000), 3 orders = 1500000
            assertThat(totalSpent).isEqualByComparingTo(new BigDecimal("1500000"));
        }
    }
}
