package com.ecommerce.order.saga;

import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.event.dto.OrderCancelledEvent;
import com.ecommerce.event.dto.OrderCreatedEvent;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.model.entity.OrderItem;
import com.ecommerce.order.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.kafka.core.KafkaTemplate;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("OrderSagaOrchestrator Unit Tests")
class OrderSagaOrchestratorTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private OutboxEventPublisher outboxEventPublisher;

    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @Mock
    private SagaStateRepository sagaStateRepository;

    @InjectMocks
    private OrderSagaOrchestrator sagaOrchestrator;

    // In-memory store to simulate Redis behavior
    private Map<UUID, OrderSagaState> sagaStateStore;

    @Captor
    private ArgumentCaptor<String> topicCaptor;

    @Captor
    private ArgumentCaptor<String> keyCaptor;

    @Captor
    private ArgumentCaptor<Object> messageCaptor;

    // Test fixtures
    private UUID orderId;
    private UUID userId;
    private String orderNumber;
    private Order testOrder;

    @BeforeEach
    void setUp() {
        orderId = UUID.randomUUID();
        userId = UUID.randomUUID();
        orderNumber = "ORD-20251230-123456";

        // Initialize in-memory saga state store
        sagaStateStore = new HashMap<>();

        // Configure SagaStateRepository mock to use in-memory store
        doAnswer(invocation -> {
            OrderSagaState state = invocation.getArgument(0);
            sagaStateStore.put(state.getOrderId(), state);
            return null;
        }).when(sagaStateRepository).save(any(OrderSagaState.class));

        when(sagaStateRepository.findByOrderId(any(UUID.class))).thenAnswer(invocation -> {
            UUID id = invocation.getArgument(0);
            return Optional.ofNullable(sagaStateStore.get(id));
        });

        // Create order with items
        testOrder = Order.builder()
                .orderNumber(orderNumber)
                .userId(userId)
                .status(Order.OrderStatus.PENDING)
                .subtotal(new BigDecimal("200000"))
                .totalAmount(new BigDecimal("200000"))
                .currency("VND")
                .paymentMethod("CREDIT_CARD")
                .build();
        testOrder.setId(orderId);

        // Add an item
        OrderItem item = OrderItem.builder()
                .productId(UUID.randomUUID())
                .productName("Test Product")
                .productSku("SKU-001")
                .quantity(2)
                .unitPrice(new BigDecimal("100000"))
                .subtotal(new BigDecimal("200000"))
                .build();
        item.setId(UUID.randomUUID());
        testOrder.addItem(item);
    }

    @Nested
    @DisplayName("startSaga Tests")
    class StartSagaTests {

        @Test
        @DisplayName("Should create saga state and request inventory reservation")
        void startSaga_Success() {
            // Arrange
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));

            // Act
            OrderSagaState result = sagaOrchestrator.startSaga(testOrder);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getOrderId()).isEqualTo(orderId);
            assertThat(result.getOrderNumber()).isEqualTo(orderNumber);
            assertThat(result.getUserId()).isEqualTo(userId);
            assertThat(result.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.INVENTORY_RESERVING);
            assertThat(result.getStatus()).isEqualTo(OrderSagaState.SagaStatus.IN_PROGRESS);
            assertThat(result.isInventoryReserved()).isFalse();
            assertThat(result.isPaymentProcessed()).isFalse();
        }

        @Test
        @DisplayName("Should send inventory reservation request for each item")
        void startSaga_SendsInventoryRequests() {
            // Arrange
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));

            // Act
            sagaOrchestrator.startSaga(testOrder);

            // Assert
            verify(kafkaTemplate, times(testOrder.getItems().size()))
                    .send(topicCaptor.capture(), keyCaptor.capture(), messageCaptor.capture());

            assertThat(topicCaptor.getValue()).contains("inventory");
            assertThat(keyCaptor.getValue()).isEqualTo(orderId.toString());
        }

        @Test
        @DisplayName("Should track saga state in memory")
        void startSaga_TracksState() {
            // Arrange
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));

            // Act
            sagaOrchestrator.startSaga(testOrder);

            // Assert
            OrderSagaState retrievedState = sagaOrchestrator.getSagaState(orderId);
            assertThat(retrievedState).isNotNull();
            assertThat(retrievedState.getOrderId()).isEqualTo(orderId);
        }
    }

    @Nested
    @DisplayName("onInventoryReserved Tests")
    class OnInventoryReservedTests {

        @BeforeEach
        void setUpSaga() {
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));
            sagaOrchestrator.startSaga(testOrder);
        }

        @Test
        @DisplayName("Should proceed to payment processing when inventory reserved successfully")
        void onInventoryReserved_Success() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);

            // Act
            sagaOrchestrator.onInventoryReserved(orderId, true, null);

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);
            assertThat(state.isInventoryReserved()).isTrue();
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.PAYMENT_PROCESSING);

            // Verify payment request was sent
            verify(kafkaTemplate, atLeastOnce()).send(contains("payment"), anyString(), any());
        }

        @Test
        @DisplayName("Should update order status when inventory reserved")
        void onInventoryReserved_UpdatesOrderStatus() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

            // Act
            sagaOrchestrator.onInventoryReserved(orderId, true, null);

            // Assert - save is called twice: once for INVENTORY_RESERVED, once for PAYMENT_PENDING
            verify(orderRepository, atLeast(1)).save(argThat(order ->
                    order.getStatus() == Order.OrderStatus.INVENTORY_RESERVED ||
                    order.getStatus() == Order.OrderStatus.PAYMENT_PENDING
            ));
        }

        @Test
        @DisplayName("Should trigger compensation when inventory reservation fails")
        void onInventoryReserved_Failed() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            String failureReason = "Product out of stock";

            // Act
            sagaOrchestrator.onInventoryReserved(orderId, false, failureReason);

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);
            assertThat(state.getFailureReason()).contains(failureReason);
        }

        @Test
        @DisplayName("Should log warning when saga state not found")
        void onInventoryReserved_NoState() {
            // Arrange
            UUID unknownOrderId = UUID.randomUUID();

            // Act & Assert - should not throw
            assertThatCode(() -> sagaOrchestrator.onInventoryReserved(unknownOrderId, true, null))
                    .doesNotThrowAnyException();
        }
    }

    @Nested
    @DisplayName("onPaymentProcessed Tests")
    class OnPaymentProcessedTests {

        private UUID paymentId;

        @BeforeEach
        void setUpSaga() {
            paymentId = UUID.randomUUID();
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));
            sagaOrchestrator.startSaga(testOrder);

            // Simulate inventory reserved
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            sagaOrchestrator.onInventoryReserved(orderId, true, null);
        }

        @Test
        @DisplayName("Should complete saga when payment processed successfully")
        void onPaymentProcessed_Success() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            // Act
            sagaOrchestrator.onPaymentProcessed(orderId, paymentId, true, null);

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);
            assertThat(state.isPaymentProcessed()).isTrue();
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.COMPLETED);
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPLETED);
        }

        @Test
        @DisplayName("Should update order with payment ID and paidAt")
        void onPaymentProcessed_UpdatesOrder() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            // Act
            sagaOrchestrator.onPaymentProcessed(orderId, paymentId, true, null);

            // Assert
            verify(orderRepository, atLeastOnce()).save(argThat(order ->
                    order.getPaymentId() != null &&
                    order.getPaymentId().equals(paymentId) &&
                    order.getPaidAt() != null
            ));
        }

        @Test
        @DisplayName("Should publish OrderCreatedEvent when saga completes")
        void onPaymentProcessed_PublishesEvent() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            // Act
            sagaOrchestrator.onPaymentProcessed(orderId, paymentId, true, null);

            // Assert
            verify(outboxEventPublisher).publish(anyString(), any(OrderCreatedEvent.class));
        }

        @Test
        @DisplayName("Should trigger compensation when payment fails")
        void onPaymentProcessed_Failed() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            String failureReason = "Insufficient funds";

            // Act
            sagaOrchestrator.onPaymentProcessed(orderId, null, false, failureReason);

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);
            assertThat(state.getFailureReason()).contains(failureReason);
        }

        @Test
        @DisplayName("Should log error when order not found")
        void onPaymentProcessed_OrderNotFound() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.empty());

            // Act & Assert - should not throw
            assertThatCode(() -> sagaOrchestrator.onPaymentProcessed(orderId, paymentId, true, null))
                    .doesNotThrowAnyException();
        }

        @Test
        @DisplayName("Should log warning when saga state not found")
        void onPaymentProcessed_NoState() {
            // Arrange
            UUID unknownOrderId = UUID.randomUUID();

            // Act & Assert - should not throw
            assertThatCode(() -> sagaOrchestrator.onPaymentProcessed(unknownOrderId, paymentId, true, null))
                    .doesNotThrowAnyException();
        }
    }

    @Nested
    @DisplayName("compensate Tests")
    class CompensateTests {

        @BeforeEach
        void setUpSaga() {
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));
            sagaOrchestrator.startSaga(testOrder);
        }

        @Test
        @DisplayName("Should initiate refund when payment was processed")
        void compensate_WithPaymentProcessed() {
            // Arrange
            UUID paymentId = UUID.randomUUID();
            testOrder.setPaymentId(paymentId);

            // Simulate inventory reserved and payment processed
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            sagaOrchestrator.onInventoryReserved(orderId, true, null);
            sagaOrchestrator.onPaymentProcessed(orderId, paymentId, true, null);

            reset(kafkaTemplate);
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));

            // Act
            sagaOrchestrator.compensate(orderId, "Test compensation");

            // Assert
            verify(kafkaTemplate, atLeastOnce()).send(contains("refund"), anyString(), any());
        }

        @Test
        @DisplayName("Should release inventory when inventory was reserved")
        void compensate_WithInventoryReserved() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            sagaOrchestrator.onInventoryReserved(orderId, true, null);

            reset(kafkaTemplate);
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));

            // Act
            sagaOrchestrator.compensate(orderId, "Test compensation");

            // Assert
            verify(kafkaTemplate, atLeastOnce()).send(contains("release"), anyString(), any());
        }

        @Test
        @DisplayName("Should update order status to FAILED")
        void compensate_UpdatesOrderStatus() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            String reason = "Test compensation reason";

            // Act
            sagaOrchestrator.compensate(orderId, reason);

            // Assert
            verify(orderRepository).save(argThat(order ->
                    order.getStatus() == Order.OrderStatus.FAILED &&
                    order.getCancelledAt() != null &&
                    reason.equals(order.getCancellationReason())
            ));
        }

        @Test
        @DisplayName("Should publish OrderCancelledEvent")
        void compensate_PublishesEvent() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            // Act
            sagaOrchestrator.compensate(orderId, "Test compensation");

            // Assert
            verify(outboxEventPublisher).publish(anyString(), any(OrderCancelledEvent.class));
        }

        @Test
        @DisplayName("Should update saga state to COMPENSATED")
        void compensate_UpdatesState() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());

            // Act
            sagaOrchestrator.compensate(orderId, "Test compensation");

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.COMPENSATED);
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
        }

        @Test
        @DisplayName("Should log warning when saga state not found")
        void compensate_NoState() {
            // Arrange
            UUID unknownOrderId = UUID.randomUUID();

            // Act & Assert - should not throw
            assertThatCode(() -> sagaOrchestrator.compensate(unknownOrderId, "reason"))
                    .doesNotThrowAnyException();
        }

        @Test
        @DisplayName("Should log error when order not found")
        void compensate_OrderNotFound() {
            // Arrange
            when(orderRepository.findById(orderId)).thenReturn(Optional.empty());

            // Act & Assert - should not throw
            assertThatCode(() -> sagaOrchestrator.compensate(orderId, "reason"))
                    .doesNotThrowAnyException();
        }
    }

    @Nested
    @DisplayName("getSagaState Tests")
    class GetSagaStateTests {

        @Test
        @DisplayName("Should return saga state when exists")
        void getSagaState_Exists() {
            // Arrange
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));
            sagaOrchestrator.startSaga(testOrder);

            // Act
            OrderSagaState result = sagaOrchestrator.getSagaState(orderId);

            // Assert
            assertThat(result).isNotNull();
            assertThat(result.getOrderId()).isEqualTo(orderId);
        }

        @Test
        @DisplayName("Should return null when saga state does not exist")
        void getSagaState_NotExists() {
            // Arrange
            UUID unknownOrderId = UUID.randomUUID();

            // Act
            OrderSagaState result = sagaOrchestrator.getSagaState(unknownOrderId);

            // Assert
            assertThat(result).isNull();
        }
    }

    @Nested
    @DisplayName("completeSaga Tests")
    class CompleteSagaTests {

        @BeforeEach
        void setUpSaga() {
            when(kafkaTemplate.send(anyString(), anyString(), any())).thenReturn(CompletableFuture.completedFuture(null));
            sagaOrchestrator.startSaga(testOrder);
        }

        @Test
        @DisplayName("Should mark saga as completed")
        void completeSaga_MarksCompleted() {
            // Arrange
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            doNothing().when(outboxEventPublisher).publish(anyString(), any());
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);

            // Act
            sagaOrchestrator.completeSaga(testOrder, state);

            // Assert
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.COMPLETED);
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPLETED);
        }

        @Test
        @DisplayName("Should update order status to PROCESSING")
        void completeSaga_UpdatesOrderStatus() {
            // Arrange
            when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
            doNothing().when(outboxEventPublisher).publish(anyString(), any());
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);

            // Act
            sagaOrchestrator.completeSaga(testOrder, state);

            // Assert
            verify(orderRepository).save(argThat(order ->
                    order.getStatus() == Order.OrderStatus.PROCESSING
            ));
        }

        @Test
        @DisplayName("Should publish OrderCreatedEvent with all order items")
        void completeSaga_PublishesEventWithItems() {
            // Arrange
            when(orderRepository.save(any(Order.class))).thenReturn(testOrder);
            ArgumentCaptor<OrderCreatedEvent> eventCaptor = ArgumentCaptor.forClass(OrderCreatedEvent.class);
            doNothing().when(outboxEventPublisher).publish(anyString(), eventCaptor.capture());
            OrderSagaState state = sagaOrchestrator.getSagaState(orderId);

            // Act
            sagaOrchestrator.completeSaga(testOrder, state);

            // Assert
            OrderCreatedEvent capturedEvent = eventCaptor.getValue();
            assertThat(capturedEvent.getOrderId()).isEqualTo(orderId);
            assertThat(capturedEvent.getOrderNumber()).isEqualTo(orderNumber);
            assertThat(capturedEvent.getUserId()).isEqualTo(userId);
            assertThat(capturedEvent.getItems()).hasSize(testOrder.getItems().size());
        }
    }
}
