package com.ecommerce.order.integration;

import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.model.entity.OrderItem;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import com.ecommerce.order.saga.OrderSagaState;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.serializer.JsonDeserializer;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;

@DisplayName("Kafka Integration Tests")
class KafkaIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private KafkaTemplate<String, Object> kafkaTemplate;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderSagaOrchestrator sagaOrchestrator;

    private UUID userId;
    private Order testOrder;
    private Consumer<String, Map<String, Object>> consumer;

    @BeforeEach
    void setUp() {
        orderRepository.deleteAll();
        userId = UUID.randomUUID();

        // Create test order
        testOrder = Order.builder()
                .orderNumber("ORD-KAFKA-TEST-001")
                .userId(userId)
                .status(Order.OrderStatus.PENDING)
                .paymentMethod("CREDIT_CARD")
                .currency("VND")
                .subtotal(new BigDecimal("200000"))
                .discountAmount(BigDecimal.ZERO)
                .shippingAmount(BigDecimal.ZERO)
                .taxAmount(BigDecimal.ZERO)
                .totalAmount(new BigDecimal("200000"))
                .build();

        // Add item
        OrderItem item = OrderItem.builder()
                .productId(UUID.randomUUID())
                .productName("Test Product")
                .productSku("SKU-KAFKA-001")
                .quantity(2)
                .unitPrice(new BigDecimal("100000"))
                .subtotal(new BigDecimal("200000"))
                .discountAmount(BigDecimal.ZERO)
                .build();
        testOrder.addItem(item);

        // Save order
        testOrder = orderRepository.save(testOrder);
    }

    @AfterEach
    void tearDown() {
        if (consumer != null) {
            consumer.close();
        }
    }

    /**
     * Create a Kafka consumer for testing.
     */
    private Consumer<String, Map<String, Object>> createConsumer(String topic) {
        Map<String, Object> consumerProps = new HashMap<>();
        consumerProps.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, kafkaContainer.getBootstrapServers());
        consumerProps.put(ConsumerConfig.GROUP_ID_CONFIG, "test-group-" + UUID.randomUUID());
        consumerProps.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        consumerProps.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        consumerProps.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, JsonDeserializer.class);
        consumerProps.put(JsonDeserializer.TRUSTED_PACKAGES, "*");

        ConsumerFactory<String, Map<String, Object>> cf = new DefaultKafkaConsumerFactory<>(
                consumerProps,
                new StringDeserializer(),
                new JsonDeserializer<>(Map.class, false));

        consumer = cf.createConsumer();
        consumer.subscribe(Collections.singletonList(topic));
        return consumer;
    }

    @Nested
    @DisplayName("Inventory Reservation Request Tests")
    class InventoryReservationRequestTests {

        @Test
        @DisplayName("Should send inventory reservation request when saga starts")
        void startSaga_SendsInventoryRequest() {
            // Arrange
            Consumer<String, Map<String, Object>> testConsumer = createConsumer("inventory.reserve.request");

            // Act
            sagaOrchestrator.startSaga(testOrder);

            // Assert - verify message was sent
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = testConsumer.poll(Duration.ofMillis(1000));
                assertThat(records.count()).isGreaterThan(0);
            });
        }

        @Test
        @DisplayName("Should create saga state when saga starts")
        void startSaga_CreatesSagaState() {
            // Act
            OrderSagaState state = sagaOrchestrator.startSaga(testOrder);

            // Assert
            assertThat(state).isNotNull();
            assertThat(state.getOrderId()).isEqualTo(testOrder.getId());
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.IN_PROGRESS);
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.INVENTORY_RESERVING);
        }
    }

    @Nested
    @DisplayName("Inventory Reserved Response Tests")
    class InventoryReservedResponseTests {

        @BeforeEach
        void startSaga() {
            sagaOrchestrator.startSaga(testOrder);
        }

        @Test
        @DisplayName("Should proceed to payment when inventory reserved successfully")
        @Transactional
        void onInventoryReserved_Success_ProceedsToPayment() {
            // Act
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), true, null);

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.isInventoryReserved()).isTrue();
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.PAYMENT_PROCESSING);

            // Verify order status updated
            Order updatedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isIn(
                    Order.OrderStatus.INVENTORY_RESERVED,
                    Order.OrderStatus.PAYMENT_PENDING
            );
        }

        @Test
        @DisplayName("Should start compensation when inventory reservation fails")
        @Transactional
        void onInventoryReserved_Failed_StartsCompensation() {
            // Act
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), false, "Product out of stock");

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.getFailureReason()).contains("out of stock");

            // Verify order status
            Order updatedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
        }
    }

    @Nested
    @DisplayName("Payment Processed Response Tests")
    class PaymentProcessedResponseTests {

        @BeforeEach
        void setupSagaWithInventoryReserved() {
            sagaOrchestrator.startSaga(testOrder);
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), true, null);
        }

        @Test
        @DisplayName("Should complete saga when payment processed successfully")
        @Transactional
        void onPaymentProcessed_Success_CompletesSaga() {
            // Arrange
            UUID paymentId = UUID.randomUUID();

            // Act
            sagaOrchestrator.onPaymentProcessed(testOrder.getId(), paymentId, true, null);

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.isPaymentProcessed()).isTrue();
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPLETED);
            assertThat(state.getCurrentStep()).isEqualTo(OrderSagaState.SagaStep.COMPLETED);

            // Verify order updated
            Order updatedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(updatedOrder.getPaymentId()).isEqualTo(paymentId);
            assertThat(updatedOrder.getPaidAt()).isNotNull();
        }

        @Test
        @DisplayName("Should start compensation when payment fails")
        @Transactional
        void onPaymentProcessed_Failed_StartsCompensation() {
            // Act
            sagaOrchestrator.onPaymentProcessed(testOrder.getId(), null, false, "Insufficient funds");

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.getFailureReason()).contains("Insufficient funds");

            // Compensation should have released inventory
            // Order should be in FAILED status
            Order updatedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(updatedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
        }
    }

    @Nested
    @DisplayName("Compensation Flow Tests")
    class CompensationFlowTests {

        @Test
        @DisplayName("Should release inventory during compensation")
        @Transactional
        void compensate_ReleasesInventory() {
            // Arrange
            sagaOrchestrator.startSaga(testOrder);
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), true, null);

            // Create consumer for inventory release topic
            Consumer<String, Map<String, Object>> releaseConsumer = createConsumer("inventory.release.request");

            // Act
            sagaOrchestrator.compensate(testOrder.getId(), "Test compensation");

            // Assert - verify release message was sent
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = releaseConsumer.poll(Duration.ofMillis(1000));
                assertThat(records.count()).isGreaterThan(0);
            });

            // Verify saga state
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
        }

        @Test
        @DisplayName("Should request refund during compensation if payment was processed")
        @Transactional
        void compensate_RequestsRefund() {
            // Arrange
            UUID paymentId = UUID.randomUUID();
            testOrder.setPaymentId(paymentId);
            orderRepository.save(testOrder);

            sagaOrchestrator.startSaga(testOrder);
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), true, null);
            sagaOrchestrator.onPaymentProcessed(testOrder.getId(), paymentId, true, null);

            // Create consumer for refund topic
            Consumer<String, Map<String, Object>> refundConsumer = createConsumer("payment.refund.request");

            // Act
            sagaOrchestrator.compensate(testOrder.getId(), "Customer requested cancellation");

            // Assert - verify refund message was sent
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = refundConsumer.poll(Duration.ofMillis(1000));
                assertThat(records.count()).isGreaterThan(0);
            });
        }
    }

    @Nested
    @DisplayName("Full Saga Flow Tests")
    class FullSagaFlowTests {

        @Test
        @DisplayName("Should complete full happy path saga flow")
        @Transactional
        void fullSagaFlow_HappyPath() {
            // Step 1: Start saga
            OrderSagaState state = sagaOrchestrator.startSaga(testOrder);
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.IN_PROGRESS);

            // Step 2: Simulate inventory reserved response
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), true, null);
            state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.isInventoryReserved()).isTrue();

            // Step 3: Simulate payment processed response
            UUID paymentId = UUID.randomUUID();
            sagaOrchestrator.onPaymentProcessed(testOrder.getId(), paymentId, true, null);
            state = sagaOrchestrator.getSagaState(testOrder.getId());

            // Assert final state
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPLETED);
            assertThat(state.isInventoryReserved()).isTrue();
            assertThat(state.isPaymentProcessed()).isTrue();
            assertThat(state.isNotificationSent()).isTrue();

            // Verify order in database
            Order completedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(completedOrder.getPaymentId()).isEqualTo(paymentId);
            assertThat(completedOrder.getStatus()).isEqualTo(Order.OrderStatus.PROCESSING);
        }

        @Test
        @DisplayName("Should handle inventory failure and compensate")
        @Transactional
        void fullSagaFlow_InventoryFailed() {
            // Step 1: Start saga
            sagaOrchestrator.startSaga(testOrder);

            // Step 2: Simulate inventory reservation failure
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), false, "All items out of stock");

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
            assertThat(state.isInventoryReserved()).isFalse();
            assertThat(state.getFailureReason()).contains("out of stock");

            // Verify order status
            Order failedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(failedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
            assertThat(failedOrder.getCancellationReason()).contains("out of stock");
        }

        @Test
        @DisplayName("Should handle payment failure and compensate with inventory release")
        @Transactional
        void fullSagaFlow_PaymentFailed() {
            // Step 1: Start saga
            sagaOrchestrator.startSaga(testOrder);

            // Step 2: Inventory reserved successfully
            sagaOrchestrator.onInventoryReserved(testOrder.getId(), true, null);

            // Step 3: Payment fails
            sagaOrchestrator.onPaymentProcessed(testOrder.getId(), null, false, "Card declined");

            // Assert
            OrderSagaState state = sagaOrchestrator.getSagaState(testOrder.getId());
            assertThat(state.getStatus()).isEqualTo(OrderSagaState.SagaStatus.COMPENSATED);
            assertThat(state.isInventoryReserved()).isTrue(); // Was reserved before failure
            assertThat(state.isPaymentProcessed()).isFalse();
            assertThat(state.getFailureReason()).contains("Card declined");

            // Verify order status
            Order failedOrder = orderRepository.findById(testOrder.getId()).orElseThrow();
            assertThat(failedOrder.getStatus()).isEqualTo(Order.OrderStatus.FAILED);
        }
    }
}
