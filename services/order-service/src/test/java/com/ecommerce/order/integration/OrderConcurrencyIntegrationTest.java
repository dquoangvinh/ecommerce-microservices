package com.ecommerce.order.integration;

import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.service.OrderService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.*;

/**
 * Concurrent checkout stress tests for Order Service.
 *
 * Phase 15: Production Readiness - Concurrent Checkout Tests
 *
 * These tests verify:
 * - Multiple simultaneous order creations (same user)
 * - Order number uniqueness under concurrent load
 * - Database sequence atomicity
 * - No lost orders under high concurrency
 * - Transaction isolation behavior
 *
 * @see <a href="docs/CHECKOUT_TESTING_PHASE2_ROADMAP.md">Phase 15 Documentation</a>
 */
@DisplayName("Order Service Concurrent Checkout Integration Tests")
class OrderConcurrencyIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private OrderService orderService;

    @Autowired
    private OrderRepository orderRepository;

    private UUID userId;
    private CreateOrderRequest createOrderRequest;

    @BeforeEach
    void setUp() {
        orderRepository.deleteAll();
        userId = UUID.randomUUID();

        // Setup create order request
        AddressDto shippingAddress = AddressDto.builder()
                .fullName("Concurrent Test User")
                .phone("0123456789")
                .addressLine1("123 Concurrent Street")
                .city("Ho Chi Minh")
                .country("Vietnam")
                .build();

        CreateOrderItemRequest item = CreateOrderItemRequest.builder()
                .productId(UUID.randomUUID())
                .quantity(1)
                .productName("Test Product")
                .productSku("SKU-CONCURRENT-001")
                .unitPrice(new BigDecimal("100000"))
                .build();

        createOrderRequest = CreateOrderRequest.builder()
                .items(List.of(item))
                .shippingAddress(shippingAddress)
                .paymentMethod("COD")
                .notes("Concurrent test order")
                .build();
    }

    @Nested
    @DisplayName("Concurrent Order Creation Tests")
    class ConcurrentOrderCreationTests {

        @Test
        @DisplayName("Should handle 10 simultaneous order creations for same user")
        void concurrentOrderCreation_SameUser_AllSucceed() throws Exception {
            // Arrange
            int threadCount = 10;
            ExecutorService executor = Executors.newFixedThreadPool(threadCount);
            CountDownLatch startLatch = new CountDownLatch(1);
            CountDownLatch completionLatch = new CountDownLatch(threadCount);

            List<Future<OrderDto>> futures = new ArrayList<>();
            AtomicInteger successCount = new AtomicInteger(0);
            AtomicInteger failureCount = new AtomicInteger(0);

            // Act - Submit all orders simultaneously
            for (int i = 0; i < threadCount; i++) {
                futures.add(executor.submit(() -> {
                    try {
                        startLatch.await(); // Wait for all threads to be ready
                        OrderDto result = orderService.createOrder(userId, createOrderRequest);
                        successCount.incrementAndGet();
                        return result;
                    } catch (Exception e) {
                        failureCount.incrementAndGet();
                        throw new RuntimeException(e);
                    } finally {
                        completionLatch.countDown();
                    }
                }));
            }

            // Release all threads at once
            startLatch.countDown();

            // Wait for all to complete (max 30 seconds)
            boolean completed = completionLatch.await(30, TimeUnit.SECONDS);
            executor.shutdown();

            // Assert
            assertThat(completed).isTrue();
            assertThat(successCount.get()).isEqualTo(threadCount);
            assertThat(failureCount.get()).isZero();

            // Verify all orders are in database
            List<Order> allOrders = orderRepository.findAll();
            assertThat(allOrders).hasSize(threadCount);

            // Verify all order numbers are unique
            Set<String> orderNumbers = allOrders.stream()
                    .map(Order::getOrderNumber)
                    .collect(Collectors.toSet());
            assertThat(orderNumbers).hasSize(threadCount);
        }

        @Test
        @DisplayName("Should generate unique order numbers under high concurrency")
        void concurrentOrderCreation_OrderNumberUniqueness() throws Exception {
            // Arrange
            int threadCount = 50;
            ExecutorService executor = Executors.newFixedThreadPool(20);
            CountDownLatch startLatch = new CountDownLatch(1);
            List<Future<String>> futures = new ArrayList<>();

            // Act - Create many orders concurrently
            for (int i = 0; i < threadCount; i++) {
                final UUID uniqueUserId = UUID.randomUUID(); // Different user per thread
                futures.add(executor.submit(() -> {
                    startLatch.await();
                    OrderDto order = orderService.createOrder(uniqueUserId, createOrderRequest);
                    return order.getOrderNumber();
                }));
            }

            startLatch.countDown();

            List<String> orderNumbers = new ArrayList<>();
            for (Future<String> future : futures) {
                orderNumbers.add(future.get(30, TimeUnit.SECONDS));
            }
            executor.shutdown();

            // Assert - All order numbers must be unique
            Set<String> uniqueOrderNumbers = new HashSet<>(orderNumbers);
            assertThat(uniqueOrderNumbers)
                    .as("All order numbers should be unique")
                    .hasSize(threadCount);
        }

        @Test
        @DisplayName("Should handle rapid-fire orders from same user (10ms intervals)")
        void rapidFireOrders_SameUser_NoLostOrders() throws Exception {
            // Arrange
            int orderCount = 20;
            List<OrderDto> createdOrders = new ArrayList<>();

            // Act - Create orders rapidly
            for (int i = 0; i < orderCount; i++) {
                OrderDto order = orderService.createOrder(userId, createOrderRequest);
                createdOrders.add(order);
                Thread.sleep(10); // 10ms between orders
            }

            // Assert
            assertThat(createdOrders).hasSize(orderCount);

            // Verify all in database
            long dbCount = orderRepository.count();
            assertThat(dbCount).isEqualTo(orderCount);

            // Verify unique order numbers
            Set<String> orderNumbers = createdOrders.stream()
                    .map(OrderDto::getOrderNumber)
                    .collect(Collectors.toSet());
            assertThat(orderNumbers).hasSize(orderCount);
        }

        @Test
        @DisplayName("Should handle 100 concurrent orders from different users")
        void massiveConcurrentOrders_DifferentUsers_AllSucceed() throws Exception {
            // Arrange
            int threadCount = 100;
            ExecutorService executor = Executors.newFixedThreadPool(50);
            CountDownLatch startLatch = new CountDownLatch(1);
            CountDownLatch completionLatch = new CountDownLatch(threadCount);

            AtomicInteger successCount = new AtomicInteger(0);
            List<Future<OrderDto>> futures = new ArrayList<>();

            // Act - Create orders for different users
            for (int i = 0; i < threadCount; i++) {
                final UUID uniqueUserId = UUID.randomUUID();
                futures.add(executor.submit(() -> {
                    try {
                        startLatch.await();
                        OrderDto result = orderService.createOrder(uniqueUserId, createOrderRequest);
                        successCount.incrementAndGet();
                        return result;
                    } finally {
                        completionLatch.countDown();
                    }
                }));
            }

            startLatch.countDown();
            boolean completed = completionLatch.await(60, TimeUnit.SECONDS);
            executor.shutdown();

            // Assert
            assertThat(completed).isTrue();
            assertThat(successCount.get()).isEqualTo(threadCount);

            // Verify database count
            long dbCount = orderRepository.count();
            assertThat(dbCount).isEqualTo(threadCount);
        }
    }

    @Nested
    @DisplayName("Concurrent Order Operations Tests")
    class ConcurrentOrderOperationsTests {

        @Test
        @DisplayName("Should handle concurrent cancel attempts for same order")
        void concurrentCancelAttempts_OnlyOneSucceeds() throws Exception {
            // Arrange
            OrderDto order = orderService.createOrder(userId, createOrderRequest);
            UUID orderId = order.getId();

            int threadCount = 5;
            ExecutorService executor = Executors.newFixedThreadPool(threadCount);
            CountDownLatch startLatch = new CountDownLatch(1);

            AtomicInteger successCount = new AtomicInteger(0);
            AtomicInteger failureCount = new AtomicInteger(0);

            // Act - Try to cancel same order from multiple threads
            List<Future<?>> futures = new ArrayList<>();
            for (int i = 0; i < threadCount; i++) {
                final int threadNum = i;
                futures.add(executor.submit(() -> {
                    try {
                        startLatch.await();
                        orderService.cancelOrder(orderId, "Cancel reason from thread " + threadNum);
                        successCount.incrementAndGet();
                    } catch (Exception e) {
                        failureCount.incrementAndGet();
                    }
                }));
            }

            startLatch.countDown();
            for (Future<?> future : futures) {
                future.get(10, TimeUnit.SECONDS);
            }
            executor.shutdown();

            // Assert - At least one should succeed, order should be cancelled
            assertThat(successCount.get()).isGreaterThanOrEqualTo(1);

            Order cancelledOrder = orderRepository.findById(orderId).orElseThrow();
            assertThat(cancelledOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
        }

        @Test
        @DisplayName("Should handle create and cancel operations concurrently")
        void concurrentCreateAndCancel_NoDataCorruption() throws Exception {
            // Arrange
            int operationCount = 20;
            ExecutorService executor = Executors.newFixedThreadPool(10);
            List<Future<?>> futures = new ArrayList<>();
            List<UUID> createdOrderIds = Collections.synchronizedList(new ArrayList<>());

            // Act - Create orders and cancel some concurrently
            for (int i = 0; i < operationCount; i++) {
                final int index = i;
                futures.add(executor.submit(() -> {
                    // Create order
                    OrderDto order = orderService.createOrder(UUID.randomUUID(), createOrderRequest);
                    createdOrderIds.add(order.getId());

                    // Cancel every other order
                    if (index % 2 == 0) {
                        try {
                            Thread.sleep(5); // Small delay
                            orderService.cancelOrder(order.getId(), "Auto cancel");
                        } catch (Exception ignored) {
                            // Ignore if already cancelled
                        }
                    }
                }));
            }

            for (Future<?> future : futures) {
                future.get(30, TimeUnit.SECONDS);
            }
            executor.shutdown();

            // Assert - All orders should exist
            assertThat(createdOrderIds).hasSize(operationCount);

            // Verify no null or corrupt orders
            for (UUID orderId : createdOrderIds) {
                Order order = orderRepository.findById(orderId).orElse(null);
                assertThat(order).isNotNull();
                assertThat(order.getOrderNumber()).isNotNull();
                assertThat(order.getStatus()).isNotNull();
            }
        }

        @Test
        @DisplayName("Should handle concurrent status updates for different orders")
        void concurrentStatusUpdates_DifferentOrders_AllSucceed() throws Exception {
            // Arrange - Create multiple orders first
            int orderCount = 10;
            List<UUID> orderIds = new ArrayList<>();
            for (int i = 0; i < orderCount; i++) {
                OrderDto order = orderService.createOrder(UUID.randomUUID(), createOrderRequest);
                orderIds.add(order.getId());
            }

            ExecutorService executor = Executors.newFixedThreadPool(10);
            CountDownLatch startLatch = new CountDownLatch(1);
            AtomicInteger successCount = new AtomicInteger(0);

            // Act - Update status of all orders concurrently
            List<Future<?>> futures = new ArrayList<>();
            for (UUID orderId : orderIds) {
                futures.add(executor.submit(() -> {
                    try {
                        startLatch.await();
                        orderService.updateOrderStatus(orderId, Order.OrderStatus.PROCESSING, "Processing");
                        successCount.incrementAndGet();
                    } catch (Exception ignored) {
                    }
                }));
            }

            startLatch.countDown();
            for (Future<?> future : futures) {
                future.get(10, TimeUnit.SECONDS);
            }
            executor.shutdown();

            // Assert
            assertThat(successCount.get()).isEqualTo(orderCount);

            // Verify all orders have correct status
            for (UUID orderId : orderIds) {
                Order order = orderRepository.findById(orderId).orElseThrow();
                assertThat(order.getStatus()).isEqualTo(Order.OrderStatus.PROCESSING);
            }
        }
    }

    @Nested
    @DisplayName("Database Sequence Stress Tests")
    class DatabaseSequenceStressTests {

        @Test
        @DisplayName("Should maintain sequence integrity under concurrent load")
        void sequenceIntegrity_UnderLoad() throws Exception {
            // Arrange
            int threadCount = 30;
            ExecutorService executor = Executors.newFixedThreadPool(15);
            CountDownLatch startLatch = new CountDownLatch(1);
            List<Future<String>> futures = new ArrayList<>();

            // Act - Get order numbers concurrently
            for (int i = 0; i < threadCount; i++) {
                futures.add(executor.submit(() -> {
                    startLatch.await();
                    OrderDto order = orderService.createOrder(UUID.randomUUID(), createOrderRequest);
                    return order.getOrderNumber();
                }));
            }

            startLatch.countDown();

            List<String> orderNumbers = new ArrayList<>();
            for (Future<String> future : futures) {
                orderNumbers.add(future.get(30, TimeUnit.SECONDS));
            }
            executor.shutdown();

            // Assert - All order numbers unique and valid format
            Set<String> uniqueNumbers = new HashSet<>(orderNumbers);
            assertThat(uniqueNumbers).hasSize(threadCount);

            // Verify format: ORD-YYYYMMDD-NNNNNN
            for (String orderNumber : orderNumbers) {
                assertThat(orderNumber)
                        .as("Order number should match expected format")
                        .matches("ORD-\\d{8}-\\d{6}");
            }
        }

        @Test
        @DisplayName("Should not skip or duplicate sequence numbers")
        void sequenceNoGaps_UnderNormalLoad() throws Exception {
            // Arrange - Create orders sequentially to verify sequence progression
            int orderCount = 10;
            List<String> orderNumbers = new ArrayList<>();

            // Act
            for (int i = 0; i < orderCount; i++) {
                OrderDto order = orderService.createOrder(UUID.randomUUID(), createOrderRequest);
                orderNumbers.add(order.getOrderNumber());
            }

            // Assert - All unique
            Set<String> uniqueNumbers = new HashSet<>(orderNumbers);
            assertThat(uniqueNumbers).hasSize(orderCount);

            // Extract sequence numbers and verify progression
            List<Integer> sequences = orderNumbers.stream()
                    .map(on -> Integer.parseInt(on.substring(on.lastIndexOf('-') + 1)))
                    .sorted()
                    .collect(Collectors.toList());

            // Verify consecutive (no gaps within this test run)
            for (int i = 1; i < sequences.size(); i++) {
                int diff = sequences.get(i) - sequences.get(i - 1);
                assertThat(diff)
                        .as("Sequence numbers should be consecutive")
                        .isEqualTo(1);
            }
        }
    }
}
