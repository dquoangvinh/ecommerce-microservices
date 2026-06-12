package com.ecommerce.order.repository;

import com.ecommerce.order.integration.BaseIntegrationTest;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.model.entity.OrderItem;
import com.ecommerce.order.model.entity.ShippingAddress;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

@DisplayName("OrderRepository Integration Tests")
class OrderRepositoryIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private OrderRepository orderRepository;

    private UUID userId;
    private Order testOrder;

    @BeforeEach
    void setUp() {
        // Clean up before each test
        orderRepository.deleteAll();

        userId = UUID.randomUUID();

        // Create test order
        ShippingAddress shippingAddress = new ShippingAddress();
        shippingAddress.setFullName("Test User");
        shippingAddress.setPhone("0123456789");
        shippingAddress.setAddressLine1("123 Test Street");
        shippingAddress.setCity("Ho Chi Minh");
        shippingAddress.setCountry("Vietnam");

        testOrder = Order.builder()
                .orderNumber("ORD-20251230-000001")
                .userId(userId)
                .status(Order.OrderStatus.PENDING)
                .shippingAddress(shippingAddress)
                .billingAddress(shippingAddress)
                .paymentMethod("CREDIT_CARD")
                .currency("VND")
                .subtotal(new BigDecimal("200000"))
                .discountAmount(BigDecimal.ZERO)
                .shippingAmount(BigDecimal.ZERO)
                .taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("200000"))
                .build();

        // Add an item
        OrderItem item = OrderItem.builder()
                .productId(UUID.randomUUID())
                .productName("Test Product")
                .productSku("SKU-001")
                .quantity(2)
                .unitPrice(new BigDecimal("100000"))
                .subtotal(new BigDecimal("200000"))
                .discountAmount(BigDecimal.ZERO)
                .build();
        testOrder.addItem(item);
    }

    @Nested
    @DisplayName("Save and Find Tests")
    class SaveAndFindTests {

        @Test
        @DisplayName("Should save order and generate UUID")
        @Transactional
        void save_GeneratesId() {
            // Act
            Order savedOrder = orderRepository.save(testOrder);

            // Assert
            assertThat(savedOrder.getId()).isNotNull();
            assertThat(savedOrder.getCreatedAt()).isNotNull();
            assertThat(savedOrder.getOrderNumber()).isEqualTo("ORD-20251230-000001");
        }

        @Test
        @DisplayName("Should find order by ID")
        @Transactional
        void findById_Found() {
            // Arrange
            Order savedOrder = orderRepository.save(testOrder);

            // Act
            Optional<Order> found = orderRepository.findById(savedOrder.getId());

            // Assert
            assertThat(found).isPresent();
            assertThat(found.get().getOrderNumber()).isEqualTo(testOrder.getOrderNumber());
            assertThat(found.get().getUserId()).isEqualTo(userId);
        }

        @Test
        @DisplayName("Should return empty when order not found")
        void findById_NotFound() {
            // Act
            Optional<Order> found = orderRepository.findById(UUID.randomUUID());

            // Assert
            assertThat(found).isEmpty();
        }

        @Test
        @DisplayName("Should find order by order number")
        @Transactional
        void findByOrderNumber_Found() {
            // Arrange
            orderRepository.save(testOrder);

            // Act
            Optional<Order> found = orderRepository.findByOrderNumber("ORD-20251230-000001");

            // Assert
            assertThat(found).isPresent();
            assertThat(found.get().getOrderNumber()).isEqualTo("ORD-20251230-000001");
        }

        @Test
        @DisplayName("Should return empty when order number not found")
        void findByOrderNumber_NotFound() {
            // Act
            Optional<Order> found = orderRepository.findByOrderNumber("INVALID-NUMBER");

            // Assert
            assertThat(found).isEmpty();
        }
    }

    @Nested
    @DisplayName("Find By User Tests")
    class FindByUserTests {

        @BeforeEach
        void createMultipleOrders() {
            // Create multiple orders for the same user
            for (int i = 1; i <= 5; i++) {
                Order order = Order.builder()
                        .orderNumber("ORD-20251230-00000" + i)
                        .userId(userId)
                        .status(i <= 3 ? Order.OrderStatus.COMPLETED : Order.OrderStatus.PENDING)
                        .paymentMethod("CREDIT_CARD")
                        .currency("VND")
                        .subtotal(new BigDecimal(i * 100000))
                        .discountAmount(BigDecimal.ZERO)
                        .shippingAmount(BigDecimal.ZERO)
                        .taxAmount(BigDecimal.ZERO)
                        .totalAmount(new BigDecimal(i * 100000))
                        .build();
                orderRepository.save(order);
            }
        }

        @Test
        @DisplayName("Should find orders by user ID with pagination")
        void findByUserId_Paginated() {
            // Arrange
            Pageable pageable = PageRequest.of(0, 3);

            // Act
            Page<Order> orders = orderRepository.findByUserId(userId, pageable);

            // Assert
            assertThat(orders.getContent()).hasSize(3);
            assertThat(orders.getTotalElements()).isEqualTo(5);
            assertThat(orders.getTotalPages()).isEqualTo(2);
        }

        @Test
        @DisplayName("Should find orders by user ID and status")
        void findByUserIdAndStatus() {
            // Arrange
            Pageable pageable = PageRequest.of(0, 10);

            // Act
            Page<Order> completedOrders = orderRepository.findByUserIdAndStatus(
                    userId, Order.OrderStatus.COMPLETED, pageable);
            Page<Order> pendingOrders = orderRepository.findByUserIdAndStatus(
                    userId, Order.OrderStatus.PENDING, pageable);

            // Assert
            assertThat(completedOrders.getContent()).hasSize(3);
            assertThat(pendingOrders.getContent()).hasSize(2);
        }

        @Test
        @DisplayName("Should return empty page when user has no orders")
        void findByUserId_NoOrders() {
            // Arrange
            UUID newUserId = UUID.randomUUID();
            Pageable pageable = PageRequest.of(0, 10);

            // Act
            Page<Order> orders = orderRepository.findByUserId(newUserId, pageable);

            // Assert
            assertThat(orders.getContent()).isEmpty();
            assertThat(orders.getTotalElements()).isZero();
        }
    }

    @Nested
    @DisplayName("Find By Status Tests")
    class FindByStatusTests {

        @BeforeEach
        void createOrdersWithDifferentStatuses() {
            Order.OrderStatus[] statuses = {
                    Order.OrderStatus.PENDING,
                    Order.OrderStatus.PENDING,
                    Order.OrderStatus.PAID,
                    Order.OrderStatus.SHIPPED,
                    Order.OrderStatus.COMPLETED
            };

            for (int i = 0; i < statuses.length; i++) {
                Order order = Order.builder()
                        .orderNumber("ORD-STATUS-" + i)
                        .userId(UUID.randomUUID())
                        .status(statuses[i])
                        .paymentMethod("CREDIT_CARD")
                        .currency("VND")
                        .subtotal(BigDecimal.valueOf(100000))
                        .totalAmount(BigDecimal.valueOf(100000))
                        .build();
                orderRepository.save(order);
            }
        }

        @Test
        @DisplayName("Should find orders by status")
        void findByStatus() {
            // Arrange
            Pageable pageable = PageRequest.of(0, 10);

            // Act
            Page<Order> pendingOrders = orderRepository.findByStatus(Order.OrderStatus.PENDING, pageable);
            Page<Order> paidOrders = orderRepository.findByStatus(Order.OrderStatus.PAID, pageable);

            // Assert
            assertThat(pendingOrders.getContent()).hasSize(2);
            assertThat(paidOrders.getContent()).hasSize(1);
        }

        @Test
        @DisplayName("Should find orders by multiple statuses")
        void findByStatusIn() {
            // Act
            List<Order> orders = orderRepository.findByStatusIn(
                    List.of(Order.OrderStatus.PENDING, Order.OrderStatus.PAID));

            // Assert
            assertThat(orders).hasSize(3);
        }
    }

    @Nested
    @DisplayName("Aggregate Query Tests")
    class AggregateQueryTests {

        @BeforeEach
        void createCompletedOrders() {
            // Create completed orders for the user
            for (int i = 1; i <= 3; i++) {
                Order order = Order.builder()
                        .orderNumber("ORD-COMPLETED-" + i)
                        .userId(userId)
                        .status(Order.OrderStatus.COMPLETED)
                        .paymentMethod("CREDIT_CARD")
                        .currency("VND")
                        .subtotal(new BigDecimal(i * 100000))
                        .totalAmount(new BigDecimal(i * 100000))
                        .build();
                orderRepository.save(order);
            }

            // Create a pending order (should not be counted)
            Order pendingOrder = Order.builder()
                    .orderNumber("ORD-PENDING-1")
                    .userId(userId)
                    .status(Order.OrderStatus.PENDING)
                    .paymentMethod("CREDIT_CARD")
                    .currency("VND")
                    .subtotal(new BigDecimal("500000"))
                    .totalAmount(new BigDecimal("500000"))
                    .build();
            orderRepository.save(pendingOrder);
        }

        @Test
        @DisplayName("Should count completed orders by user")
        void countCompletedOrdersByUser() {
            // Act
            long count = orderRepository.countCompletedOrdersByUser(userId);

            // Assert
            assertThat(count).isEqualTo(3);
        }

        @Test
        @DisplayName("Should return zero for user with no completed orders")
        void countCompletedOrdersByUser_NoOrders() {
            // Arrange
            UUID newUserId = UUID.randomUUID();

            // Act
            long count = orderRepository.countCompletedOrdersByUser(newUserId);

            // Assert
            assertThat(count).isZero();
        }

        @Test
        @DisplayName("Should calculate total spent by user")
        void getTotalSpentByUser() {
            // Act
            BigDecimal totalSpent = orderRepository.getTotalSpentByUser(userId);

            // Assert
            // 100000 + 200000 + 300000 = 600000
            assertThat(totalSpent).isEqualByComparingTo(new BigDecimal("600000"));
        }

        @Test
        @DisplayName("Should return null for user with no completed orders")
        void getTotalSpentByUser_NoOrders() {
            // Arrange
            UUID newUserId = UUID.randomUUID();

            // Act
            BigDecimal totalSpent = orderRepository.getTotalSpentByUser(newUserId);

            // Assert
            assertThat(totalSpent).isNull();
        }
    }

    @Nested
    @DisplayName("Order Number Existence Tests")
    class ExistsByOrderNumberTests {

        @Test
        @DisplayName("Should return true when order number exists")
        void existsByOrderNumber_True() {
            // Arrange
            orderRepository.save(testOrder);

            // Act
            boolean exists = orderRepository.existsByOrderNumber("ORD-20251230-000001");

            // Assert
            assertThat(exists).isTrue();
        }

        @Test
        @DisplayName("Should return false when order number does not exist")
        void existsByOrderNumber_False() {
            // Act
            boolean exists = orderRepository.existsByOrderNumber("NON-EXISTENT");

            // Assert
            assertThat(exists).isFalse();
        }
    }

    @Nested
    @DisplayName("Stale Orders Tests")
    class StaleOrdersTests {

        @Test
        @DisplayName("Should find stale pending orders")
        void findStaleOrders() {
            // Arrange
            Order oldOrder = Order.builder()
                    .orderNumber("ORD-STALE-1")
                    .userId(userId)
                    .status(Order.OrderStatus.PENDING)
                    .paymentMethod("CREDIT_CARD")
                    .currency("VND")
                    .subtotal(BigDecimal.valueOf(100000))
                    .totalAmount(BigDecimal.valueOf(100000))
                    .build();

            Order savedOldOrder = orderRepository.save(oldOrder);

            // Note: In real scenario, createdAt would be set by @CreatedDate
            // For this test, the cutoff time should be in the future
            Instant cutoffTime = Instant.now().plus(1, ChronoUnit.HOURS);

            // Act
            List<Order> staleOrders = orderRepository.findStaleOrders(cutoffTime);

            // Assert
            assertThat(staleOrders).hasSize(1);
            assertThat(staleOrders.get(0).getOrderNumber()).isEqualTo("ORD-STALE-1");
        }
    }

    @Nested
    @DisplayName("Cascade Delete Tests")
    class CascadeDeleteTests {

        @Test
        @DisplayName("Should delete order with items")
        @Transactional
        void delete_WithItems() {
            // Arrange
            Order savedOrder = orderRepository.save(testOrder);
            UUID orderId = savedOrder.getId();

            assertThat(savedOrder.getItems()).hasSize(1);

            // Act
            orderRepository.deleteById(orderId);

            // Assert
            Optional<Order> deleted = orderRepository.findById(orderId);
            assertThat(deleted).isEmpty();
        }
    }

    @Nested
    @DisplayName("Order with Status History Tests")
    class StatusHistoryTests {

        @Test
        @DisplayName("Should save order with status history")
        @Transactional
        void save_WithStatusHistory() {
            // Arrange
            testOrder.addStatusHistory(Order.OrderStatus.PENDING, "Order created");
            testOrder.addStatusHistory(Order.OrderStatus.PAID, "Payment confirmed");

            // Act
            Order savedOrder = orderRepository.save(testOrder);

            // Assert
            Order found = orderRepository.findById(savedOrder.getId()).orElseThrow();
            assertThat(found.getStatusHistory()).hasSize(2);
            assertThat(found.getStatus()).isEqualTo(Order.OrderStatus.PAID);
        }
    }
}
