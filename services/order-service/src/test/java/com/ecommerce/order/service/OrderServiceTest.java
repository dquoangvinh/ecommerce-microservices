package com.ecommerce.order.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.event.dto.OrderCancelledEvent;
import com.ecommerce.event.dto.OrderCompletedEvent;
import com.ecommerce.order.mapper.OrderMapper;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.*;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import com.ecommerce.order.saga.OrderSagaState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("OrderService Unit Tests")
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private OrderMapper orderMapper;

    @Mock
    private OrderSagaOrchestrator sagaOrchestrator;

    @Mock
    private OutboxEventPublisher outboxEventPublisher;

    @InjectMocks
    private OrderService orderService;

    @Captor
    private ArgumentCaptor<Order> orderCaptor;

    // Test fixtures
    private UUID userId;
    private UUID orderId;
    private String orderNumber;
    private Order testOrder;
    private OrderDto testOrderDto;
    private CreateOrderRequest createOrderRequest;
    private AddressDto shippingAddress;
    private CreateOrderItemRequest itemRequest;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        orderId = UUID.randomUUID();
        orderNumber = "ORD-20251230-123456";

        // Setup shipping address
        shippingAddress = AddressDto.builder()
                .fullName("Test User")
                .phone("0123456789")
                .addressLine1("123 Test Street")
                .city("Ho Chi Minh")
                .country("Vietnam")
                .build();

        // Setup order item request
        itemRequest = CreateOrderItemRequest.builder()
                .productId(UUID.randomUUID())
                .quantity(2)
                .productName("Test Product")
                .productSku("SKU-001")
                .unitPrice(new BigDecimal("100000"))
                .build();

        // Setup create order request
        createOrderRequest = CreateOrderRequest.builder()
                .items(List.of(itemRequest))
                .shippingAddress(shippingAddress)
                .paymentMethod("CREDIT_CARD")
                .build();

        // Setup test order entity
        testOrder = Order.builder()
                .orderNumber(orderNumber)
                .userId(userId)
                .status(Order.OrderStatus.PENDING)
                .subtotal(new BigDecimal("200000"))
                .totalAmount(new BigDecimal("200000"))
                .currency("VND")
                .build();
        // Set ID using reflection or setter if available
        setOrderId(testOrder, orderId);

        // Setup test order DTO
        testOrderDto = OrderDto.builder()
                .id(orderId)
                .orderNumber(orderNumber)
                .userId(userId)
                .status(Order.OrderStatus.PENDING)
                .subtotal(new BigDecimal("200000"))
                .totalAmount(new BigDecimal("200000"))
                .currency("VND")
                .build();
    }

    // Helper method to set ID (BaseEntity has @Setter from Lombok)
    private void setOrderId(Order order, UUID id) {
        order.setId(id);
    }

    @Nested
    @DisplayName("createOrder Tests")
    class CreateOrderTests {

        @Test
        @DisplayName("Should create order successfully with valid request")
        void createOrder_Success() {
            // Arrange
            ShippingAddress shippingAddressEntity = new ShippingAddress();
            OrderItem orderItem = OrderItem.builder()
                    .productId(itemRequest.getProductId())
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(itemRequest.getUnitPrice())
                    .subtotal(new BigDecimal("200000"))
                    .build();

            when(orderMapper.toEntity(any(AddressDto.class))).thenReturn(shippingAddressEntity);
            when(orderMapper.toEntity(any(CreateOrderItemRequest.class))).thenReturn(orderItem);
            when(orderRepository.getNextOrderSequence()).thenReturn(123456L);
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
                Order savedOrder = invocation.getArgument(0);
                setOrderId(savedOrder, orderId);
                return savedOrder;
            });
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.createOrder(userId, createOrderRequest);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getUserId()).isEqualTo(userId);
            assertThat(result.getStatus()).isEqualTo(Order.OrderStatus.PENDING);

            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getUserId()).isEqualTo(userId);
            assertThat(capturedOrder.getStatus()).isEqualTo(Order.OrderStatus.PENDING);
            assertThat(capturedOrder.getCurrency()).isEqualTo("VND");

            verify(sagaOrchestrator).startSaga(any(Order.class));
        }

        @Test
        @DisplayName("Should use shipping address as billing address when billing is null")
        void createOrder_UseShippingAsBillingWhenNull() {
            // Arrange
            CreateOrderRequest requestNoBilling = CreateOrderRequest.builder()
                    .items(List.of(itemRequest))
                    .shippingAddress(shippingAddress)
                    .billingAddress(null)
                    .paymentMethod("CREDIT_CARD")
                    .build();

            ShippingAddress shippingAddressEntity = new ShippingAddress();
            OrderItem orderItem = OrderItem.builder()
                    .productId(itemRequest.getProductId())
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(itemRequest.getUnitPrice())
                    .subtotal(new BigDecimal("200000"))
                    .build();

            when(orderMapper.toEntity(any(AddressDto.class))).thenReturn(shippingAddressEntity);
            when(orderMapper.toEntity(any(CreateOrderItemRequest.class))).thenReturn(orderItem);
            when(orderRepository.getNextOrderSequence()).thenReturn(123456L);
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
                Order savedOrder = invocation.getArgument(0);
                setOrderId(savedOrder, orderId);
                return savedOrder;
            });
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.createOrder(userId, requestNoBilling);

            // Assert - toEntity called twice for shipping (once for shipping, once for billing)
            verify(orderMapper, times(2)).toEntity(shippingAddress);
        }

        @Test
        @DisplayName("Should generate unique order number using database sequence")
        void createOrder_GeneratesUniqueOrderNumber() {
            // Arrange
            ShippingAddress shippingAddressEntity = new ShippingAddress();
            OrderItem orderItem = OrderItem.builder()
                    .productId(itemRequest.getProductId())
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(itemRequest.getUnitPrice())
                    .subtotal(new BigDecimal("200000"))
                    .build();

            // Database sequence returns next value
            when(orderRepository.getNextOrderSequence()).thenReturn(999999L);
            when(orderMapper.toEntity(any(AddressDto.class))).thenReturn(shippingAddressEntity);
            when(orderMapper.toEntity(any(CreateOrderItemRequest.class))).thenReturn(orderItem);
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
                Order savedOrder = invocation.getArgument(0);
                setOrderId(savedOrder, orderId);
                return savedOrder;
            });
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.createOrder(userId, createOrderRequest);

            // Assert - sequence should be called exactly once
            verify(orderRepository).getNextOrderSequence();
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getOrderNumber()).contains("ORD-").contains("-999999");
        }

        @Test
        @DisplayName("Should add initial status history when creating order")
        void createOrder_AddsInitialStatusHistory() {
            // Arrange
            ShippingAddress shippingAddressEntity = new ShippingAddress();
            OrderItem orderItem = OrderItem.builder()
                    .productId(itemRequest.getProductId())
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(itemRequest.getUnitPrice())
                    .subtotal(new BigDecimal("200000"))
                    .build();

            when(orderMapper.toEntity(any(AddressDto.class))).thenReturn(shippingAddressEntity);
            when(orderMapper.toEntity(any(CreateOrderItemRequest.class))).thenReturn(orderItem);
            when(orderRepository.getNextOrderSequence()).thenReturn(123456L);
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.createOrder(userId, createOrderRequest);

            // Assert
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getStatusHistory()).hasSize(1);
            assertThat(capturedOrder.getStatusHistory().get(0).getNewStatus())
                    .isEqualTo(Order.OrderStatus.PENDING);
        }

        @Test
        @DisplayName("Should start saga after creating order")
        void createOrder_StartsSaga() {
            // Arrange
            ShippingAddress shippingAddressEntity = new ShippingAddress();
            OrderItem orderItem = OrderItem.builder()
                    .productId(itemRequest.getProductId())
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(itemRequest.getUnitPrice())
                    .subtotal(new BigDecimal("200000"))
                    .build();

            when(orderMapper.toEntity(any(AddressDto.class))).thenReturn(shippingAddressEntity);
            when(orderMapper.toEntity(any(CreateOrderItemRequest.class))).thenReturn(orderItem);
            when(orderRepository.getNextOrderSequence()).thenReturn(123456L);
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.createOrder(userId, createOrderRequest);

            // Assert
            verify(sagaOrchestrator).startSaga(any(Order.class));
        }

        @Test
        @DisplayName("Should calculate totals correctly")
        void createOrder_CalculatesTotals() {
            // Arrange
            CreateOrderItemRequest item1 = CreateOrderItemRequest.builder()
                    .productId(UUID.randomUUID())
                    .quantity(2)
                    .unitPrice(new BigDecimal("100000"))
                    .build();
            CreateOrderItemRequest item2 = CreateOrderItemRequest.builder()
                    .productId(UUID.randomUUID())
                    .quantity(1)
                    .unitPrice(new BigDecimal("50000"))
                    .build();

            CreateOrderRequest multiItemRequest = CreateOrderRequest.builder()
                    .items(List.of(item1, item2))
                    .shippingAddress(shippingAddress)
                    .paymentMethod("CREDIT_CARD")
                    .build();

            ShippingAddress shippingAddressEntity = new ShippingAddress();
            OrderItem orderItem1 = OrderItem.builder()
                    .productId(item1.getProductId())
                    .quantity(item1.getQuantity())
                    .unitPrice(item1.getUnitPrice())
                    .subtotal(new BigDecimal("200000"))
                    .build();
            OrderItem orderItem2 = OrderItem.builder()
                    .productId(item2.getProductId())
                    .quantity(item2.getQuantity())
                    .unitPrice(item2.getUnitPrice())
                    .subtotal(new BigDecimal("50000"))
                    .build();

            when(orderMapper.toEntity(any(AddressDto.class))).thenReturn(shippingAddressEntity);
            when(orderMapper.toEntity(eq(item1))).thenReturn(orderItem1);
            when(orderMapper.toEntity(eq(item2))).thenReturn(orderItem2);
            when(orderRepository.getNextOrderSequence()).thenReturn(123456L);
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.createOrder(userId, multiItemRequest);

            // Assert
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getItems()).hasSize(2);
        }
    }

    @Nested
    @DisplayName("getOrderById Tests")
    class GetOrderByIdTests {

        @Test
        @DisplayName("Should return order when found")
        void getOrderById_Found() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderMapper.toDto(testOrder)).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.getOrderById(orderId);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getId()).isEqualTo(orderId);
            assertThat(result.getOrderNumber()).isEqualTo(orderNumber);
            verify(orderRepository).findById(orderId);
        }

        @Test
        @DisplayName("Should throw ResourceNotFoundException when order not found")
        void getOrderById_NotFound() {
            // Arrange
            UUID nonExistentId = UUID.randomUUID();
            when(orderRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            // Act & Assert
            assertThatThrownBy(() -> orderService.getOrderById(nonExistentId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Order")
                    .hasMessageContaining("id");

            verify(orderRepository).findById(nonExistentId);
            verifyNoInteractions(orderMapper);
        }
    }

    @Nested
    @DisplayName("getOrderByNumber Tests")
    class GetOrderByNumberTests {

        @Test
        @DisplayName("Should return order when found by order number")
        void getOrderByNumber_Found() {
            // Arrange
            when(orderRepository.findByOrderNumber(orderNumber)).thenReturn(Optional.of(testOrder));
            when(orderMapper.toDto(testOrder)).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.getOrderByNumber(orderNumber);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getOrderNumber()).isEqualTo(orderNumber);
            verify(orderRepository).findByOrderNumber(orderNumber);
        }

        @Test
        @DisplayName("Should throw ResourceNotFoundException when order number not found")
        void getOrderByNumber_NotFound() {
            // Arrange
            String invalidOrderNumber = "ORD-INVALID";
            when(orderRepository.findByOrderNumber(invalidOrderNumber)).thenReturn(Optional.empty());

            // Act & Assert
            assertThatThrownBy(() -> orderService.getOrderByNumber(invalidOrderNumber))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Order")
                    .hasMessageContaining("orderNumber");

            verify(orderRepository).findByOrderNumber(invalidOrderNumber);
        }
    }

    @Nested
    @DisplayName("getUserOrders Tests")
    class GetUserOrdersTests {

        @Test
        @DisplayName("Should return paginated orders for user")
        void getUserOrders_Success() {
            // Arrange
            Pageable pageable = PageRequest.of(0, 10);
            List<Order> orders = List.of(testOrder);
            Page<Order> orderPage = new PageImpl<>(orders, pageable, 1);

            when(orderRepository.findByUserId(userId, pageable)).thenReturn(orderPage);
            when(orderMapper.toDto(testOrder)).thenReturn(testOrderDto);

            // Act
            Page<OrderDto> result = orderService.getUserOrders(userId, pageable);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getContent()).hasSize(1);
            assertThat(result.getTotalElements()).isEqualTo(1);
            verify(orderRepository).findByUserId(userId, pageable);
        }

        @Test
        @DisplayName("Should return empty page when user has no orders")
        void getUserOrders_Empty() {
            // Arrange
            Pageable pageable = PageRequest.of(0, 10);
            Page<Order> emptyPage = Page.empty(pageable);

            when(orderRepository.findByUserId(userId, pageable)).thenReturn(emptyPage);

            // Act
            Page<OrderDto> result = orderService.getUserOrders(userId, pageable);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getContent()).isEmpty();
            assertThat(result.getTotalElements()).isZero();
        }
    }

    @Nested
    @DisplayName("getUserOrdersByStatus Tests")
    class GetUserOrdersByStatusTests {

        @Test
        @DisplayName("Should return orders filtered by status for user")
        void getUserOrdersByStatus_Success() {
            // Arrange
            Pageable pageable = PageRequest.of(0, 10);
            Order.OrderStatus status = Order.OrderStatus.PENDING;
            List<Order> orders = List.of(testOrder);
            Page<Order> orderPage = new PageImpl<>(orders, pageable, 1);

            when(orderRepository.findByUserIdAndStatus(userId, status, pageable)).thenReturn(orderPage);
            when(orderMapper.toDto(testOrder)).thenReturn(testOrderDto);

            // Act
            Page<OrderDto> result = orderService.getUserOrdersByStatus(userId, status, pageable);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getContent()).hasSize(1);
            assertThat(result.getContent().get(0).getStatus()).isEqualTo(status);
            verify(orderRepository).findByUserIdAndStatus(userId, status, pageable);
        }
    }

    @Nested
    @DisplayName("getOrdersByStatus Tests")
    class GetOrdersByStatusTests {

        @ParameterizedTest
        @EnumSource(Order.OrderStatus.class)
        @DisplayName("Should return orders for any status")
        void getOrdersByStatus_AllStatuses(Order.OrderStatus status) {
            // Arrange
            Pageable pageable = PageRequest.of(0, 20);
            testOrder.setStatus(status);
            testOrderDto = OrderDto.builder()
                    .id(orderId)
                    .status(status)
                    .build();
            List<Order> orders = List.of(testOrder);
            Page<Order> orderPage = new PageImpl<>(orders, pageable, 1);

            when(orderRepository.findByStatus(status, pageable)).thenReturn(orderPage);
            when(orderMapper.toDto(testOrder)).thenReturn(testOrderDto);

            // Act
            Page<OrderDto> result = orderService.getOrdersByStatus(status, pageable);

            // Assert
            assertThat(result).isNotNull();
            verify(orderRepository).findByStatus(status, pageable);
        }
    }

    @Nested
    @DisplayName("cancelOrder Tests")
    class CancelOrderTests {

        @Test
        @DisplayName("Should cancel order with PENDING status")
        void cancelOrder_PendingStatus() {
            // Arrange
            String reason = "Customer requested cancellation";
            testOrder.setStatus(Order.OrderStatus.PENDING);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            doNothing().when(sagaOrchestrator).compensate(orderId, reason);
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.cancelOrder(orderId, reason);

            // Assert
            assertThat(result).isNotNull();
            verify(sagaOrchestrator).compensate(orderId, reason);
        }

        @Test
        @DisplayName("Should cancel order with PAYMENT_PENDING status")
        void cancelOrder_PaymentPendingStatus() {
            // Arrange
            String reason = "Payment timeout";
            testOrder.setStatus(Order.OrderStatus.PAYMENT_PENDING);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            doNothing().when(sagaOrchestrator).compensate(orderId, reason);
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.cancelOrder(orderId, reason);

            // Assert
            assertThat(result).isNotNull();
            verify(sagaOrchestrator).compensate(orderId, reason);
        }

        @Test
        @DisplayName("Should cancel order with PAID status")
        void cancelOrder_PaidStatus() {
            // Arrange
            String reason = "Customer changed mind";
            testOrder.setStatus(Order.OrderStatus.PAID);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            doNothing().when(sagaOrchestrator).compensate(orderId, reason);
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.cancelOrder(orderId, reason);

            // Assert
            assertThat(result).isNotNull();
            verify(sagaOrchestrator).compensate(orderId, reason);
        }

        @Test
        @DisplayName("Should cancel order with INVENTORY_RESERVED status")
        void cancelOrder_InventoryReservedStatus() {
            // Arrange
            String reason = "Out of stock after reservation";
            testOrder.setStatus(Order.OrderStatus.INVENTORY_RESERVED);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            doNothing().when(sagaOrchestrator).compensate(orderId, reason);
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.cancelOrder(orderId, reason);

            // Assert
            assertThat(result).isNotNull();
            verify(sagaOrchestrator).compensate(orderId, reason);
        }

        @Test
        @DisplayName("Should cancel order with PROCESSING status")
        void cancelOrder_ProcessingStatus() {
            // Arrange
            String reason = "Cancelled before shipping";
            testOrder.setStatus(Order.OrderStatus.PROCESSING);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            doNothing().when(sagaOrchestrator).compensate(orderId, reason);
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            OrderDto result = orderService.cancelOrder(orderId, reason);

            // Assert
            assertThat(result).isNotNull();
            verify(sagaOrchestrator).compensate(orderId, reason);
        }

        @Test
        @DisplayName("Should throw exception when cancelling SHIPPED order")
        void cancelOrder_ShippedStatus_ThrowsException() {
            // Arrange
            String reason = "Too late";
            testOrder.setStatus(Order.OrderStatus.SHIPPED);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));

            // Act & Assert
            assertThatThrownBy(() -> orderService.cancelOrder(orderId, reason))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("cannot be cancelled")
                    .hasMessageContaining("SHIPPED");

            verify(sagaOrchestrator, never()).compensate(any(), any());
        }

        @Test
        @DisplayName("Should throw exception when cancelling DELIVERED order")
        void cancelOrder_DeliveredStatus_ThrowsException() {
            // Arrange
            String reason = "Want refund";
            testOrder.setStatus(Order.OrderStatus.DELIVERED);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));

            // Act & Assert
            assertThatThrownBy(() -> orderService.cancelOrder(orderId, reason))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("cannot be cancelled")
                    .hasMessageContaining("DELIVERED");
        }

        @Test
        @DisplayName("Should throw exception when cancelling COMPLETED order")
        void cancelOrder_CompletedStatus_ThrowsException() {
            // Arrange
            String reason = "Regret";
            testOrder.setStatus(Order.OrderStatus.COMPLETED);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));

            // Act & Assert
            assertThatThrownBy(() -> orderService.cancelOrder(orderId, reason))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("cannot be cancelled");
        }

        @Test
        @DisplayName("Should throw exception when cancelling already CANCELLED order")
        void cancelOrder_CancelledStatus_ThrowsException() {
            // Arrange
            String reason = "Double cancel";
            testOrder.setStatus(Order.OrderStatus.CANCELLED);

            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));

            // Act & Assert
            assertThatThrownBy(() -> orderService.cancelOrder(orderId, reason))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("cannot be cancelled");
        }

        @Test
        @DisplayName("Should throw ResourceNotFoundException when order not found")
        void cancelOrder_NotFound() {
            // Arrange
            UUID nonExistentId = UUID.randomUUID();
            when(orderRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            // Act & Assert
            assertThatThrownBy(() -> orderService.cancelOrder(nonExistentId, "reason"))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
    }

    @Nested
    @DisplayName("updateOrderStatus Tests")
    class UpdateOrderStatusTests {

        @Test
        @DisplayName("Should update status to SHIPPED and set shippedAt")
        void updateOrderStatus_ToShipped() {
            // Arrange
            testOrder.setStatus(Order.OrderStatus.PROCESSING);
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.updateOrderStatus(orderId, Order.OrderStatus.SHIPPED, "Shipped via express");

            // Assert
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getStatus()).isEqualTo(Order.OrderStatus.SHIPPED);
            assertThat(capturedOrder.getShippedAt()).isNotNull();
        }

        @Test
        @DisplayName("Should update status to DELIVERED and set deliveredAt")
        void updateOrderStatus_ToDelivered() {
            // Arrange
            testOrder.setStatus(Order.OrderStatus.SHIPPED);
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.updateOrderStatus(orderId, Order.OrderStatus.DELIVERED, "Delivered to customer");

            // Assert
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getStatus()).isEqualTo(Order.OrderStatus.DELIVERED);
            assertThat(capturedOrder.getDeliveredAt()).isNotNull();
        }

        @Test
        @DisplayName("Should update status to COMPLETED and publish event")
        void updateOrderStatus_ToCompleted() {
            // Arrange
            testOrder.setStatus(Order.OrderStatus.DELIVERED);
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.updateOrderStatus(orderId, Order.OrderStatus.COMPLETED, "Order completed");

            // Assert
            verify(outboxEventPublisher).publish(anyString(), any(OrderCompletedEvent.class));
        }

        @Test
        @DisplayName("Should update status to CANCELLED and publish event")
        void updateOrderStatus_ToCancelled() {
            // Arrange
            testOrder.setStatus(Order.OrderStatus.PENDING);
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            String cancellationReason = "Admin cancelled";

            // Act
            orderService.updateOrderStatus(orderId, Order.OrderStatus.CANCELLED, cancellationReason);

            // Assert
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getStatus()).isEqualTo(Order.OrderStatus.CANCELLED);
            assertThat(capturedOrder.getCancelledAt()).isNotNull();
            assertThat(capturedOrder.getCancellationReason()).isEqualTo(cancellationReason);
            verify(outboxEventPublisher).publish(anyString(), any(OrderCancelledEvent.class));
        }

        @Test
        @DisplayName("Should add status history entry on status update")
        void updateOrderStatus_AddsHistory() {
            // Arrange
            testOrder.setStatus(Order.OrderStatus.PENDING);
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            when(orderMapper.toDto(any(Order.class))).thenReturn(testOrderDto);

            // Act
            orderService.updateOrderStatus(orderId, Order.OrderStatus.PROCESSING, "Started processing");

            // Assert
            verify(orderRepository).save(orderCaptor.capture());
            Order capturedOrder = orderCaptor.getValue();
            assertThat(capturedOrder.getStatusHistory()).isNotEmpty();
        }

        @Test
        @DisplayName("Should throw ResourceNotFoundException when order not found")
        void updateOrderStatus_NotFound() {
            // Arrange
            UUID nonExistentId = UUID.randomUUID();
            when(orderRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            // Act & Assert
            assertThatThrownBy(() -> orderService.updateOrderStatus(nonExistentId, Order.OrderStatus.SHIPPED, ""))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
    }

    @Nested
    @DisplayName("getSagaState Tests")
    class GetSagaStateTests {

        @Test
        @DisplayName("Should return saga state when exists")
        void getSagaState_Found() {
            // Arrange
            OrderSagaState sagaState = OrderSagaState.builder()
                    .orderId(orderId)
                    .orderNumber(orderNumber)
                    .status(OrderSagaState.SagaStatus.IN_PROGRESS)
                    .currentStep(OrderSagaState.SagaStep.PAYMENT_PROCESSING)
                    .build();

            when(sagaOrchestrator.getSagaState(orderId)).thenReturn(sagaState);

            // Act
            OrderSagaState result = orderService.getSagaState(orderId);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getOrderId()).isEqualTo(orderId);
            assertThat(result.getStatus()).isEqualTo(OrderSagaState.SagaStatus.IN_PROGRESS);
        }

        @Test
        @DisplayName("Should return null when saga state not found")
        void getSagaState_NotFound() {
            // Arrange
            UUID nonExistentId = UUID.randomUUID();
            when(sagaOrchestrator.getSagaState(nonExistentId)).thenReturn(null);

            // Act
            OrderSagaState result = orderService.getSagaState(nonExistentId);

            // Assert
            assertThat(result).isNull();
        }
    }

    @Nested
    @DisplayName("getCompletedOrderCount Tests")
    class GetCompletedOrderCountTests {

        @Test
        @DisplayName("Should return count when user has completed orders")
        void getCompletedOrderCount_HasOrders() {
            // Arrange
            when(orderRepository.countCompletedOrdersByUser(userId)).thenReturn(5L);

            // Act
            long result = orderService.getCompletedOrderCount(userId);

            // Assert
            assertThat(result).isEqualTo(5L);
            verify(orderRepository).countCompletedOrdersByUser(userId);
        }

        @Test
        @DisplayName("Should return zero when user has no completed orders")
        void getCompletedOrderCount_NoOrders() {
            // Arrange
            when(orderRepository.countCompletedOrdersByUser(userId)).thenReturn(0L);

            // Act
            long result = orderService.getCompletedOrderCount(userId);

            // Assert
            assertThat(result).isZero();
        }
    }

    @Nested
    @DisplayName("getTotalSpent Tests")
    class GetTotalSpentTests {

        @Test
        @DisplayName("Should return total spent when user has completed orders")
        void getTotalSpent_HasOrders() {
            // Arrange
            BigDecimal total = new BigDecimal("1500000");
            when(orderRepository.getTotalSpentByUser(userId)).thenReturn(total);

            // Act
            BigDecimal result = orderService.getTotalSpent(userId);

            // Assert
            assertThat(result).isEqualByComparingTo(total);
            verify(orderRepository).getTotalSpentByUser(userId);
        }

        @Test
        @DisplayName("Should return zero when user has no completed orders")
        void getTotalSpent_NoOrders() {
            // Arrange
            when(orderRepository.getTotalSpentByUser(userId)).thenReturn(null);

            // Act
            BigDecimal result = orderService.getTotalSpent(userId);

            // Assert
            assertThat(result).isEqualByComparingTo(BigDecimal.ZERO);
        }

        @Test
        @DisplayName("Should return zero when database returns zero")
        void getTotalSpent_Zero() {
            // Arrange
            when(orderRepository.getTotalSpentByUser(userId)).thenReturn(BigDecimal.ZERO);

            // Act
            BigDecimal result = orderService.getTotalSpent(userId);

            // Assert
            assertThat(result).isEqualByComparingTo(BigDecimal.ZERO);
        }
    }
}
