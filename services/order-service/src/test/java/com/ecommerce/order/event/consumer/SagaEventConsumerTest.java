package com.ecommerce.order.event.consumer;

import com.ecommerce.order.saga.IdempotencyService;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("SagaEventConsumer Unit Tests")
class SagaEventConsumerTest {

    @Mock
    private OrderSagaOrchestrator sagaOrchestrator;

    @Mock
    private IdempotencyService idempotencyService;

    @InjectMocks
    private SagaEventConsumer sagaEventConsumer;

    private UUID orderId;
    private UUID paymentId;

    @BeforeEach
    void setUp() {
        orderId = UUID.randomUUID();
        paymentId = UUID.randomUUID();

        // Configure IdempotencyService to allow processing by default
        when(idempotencyService.tryProcess(anyString(), anyString())).thenReturn(true);
    }

    @Nested
    @DisplayName("onInventoryReservedResponse Tests")
    class OnInventoryReservedResponseTests {

        @Test
        @DisplayName("Should call orchestrator with success=true when inventory reserved")
        void onInventoryReservedResponse_Success() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("success", true);
            event.put("reason", "");

            // Act
            sagaEventConsumer.onInventoryReservedResponse(event);

            // Assert
            verify(sagaOrchestrator).onInventoryReserved(orderId, true, "");
        }

        @Test
        @DisplayName("Should call orchestrator with success=false when inventory reservation fails")
        void onInventoryReservedResponse_Failed() {
            // Arrange
            String failureReason = "Product out of stock";
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("success", false);
            event.put("reason", failureReason);

            // Act
            sagaEventConsumer.onInventoryReservedResponse(event);

            // Assert
            verify(sagaOrchestrator).onInventoryReserved(orderId, false, failureReason);
        }

        @Test
        @DisplayName("Should use default values when fields are missing")
        void onInventoryReservedResponse_MissingFields() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            // success and reason are missing

            // Act
            sagaEventConsumer.onInventoryReservedResponse(event);

            // Assert
            verify(sagaOrchestrator).onInventoryReserved(orderId, false, "");
        }

        @Test
        @DisplayName("Should throw exception when orderId is invalid UUID")
        void onInventoryReservedResponse_InvalidUUID() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", "invalid-uuid");
            event.put("success", true);

            // Act & Assert
            assertThatThrownBy(() -> sagaEventConsumer.onInventoryReservedResponse(event))
                    .isInstanceOf(IllegalArgumentException.class);
        }

        @Test
        @DisplayName("Should throw exception when orderId is null")
        void onInventoryReservedResponse_NullOrderId() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", null);
            event.put("success", true);

            // Act & Assert
            assertThatThrownBy(() -> sagaEventConsumer.onInventoryReservedResponse(event))
                    .isInstanceOf(NullPointerException.class);
        }
    }

    @Nested
    @DisplayName("onPaymentProcessedResponse Tests")
    class OnPaymentProcessedResponseTests {

        @Test
        @DisplayName("Should call orchestrator with success=true when payment processed")
        void onPaymentProcessedResponse_Success() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("paymentId", paymentId.toString());
            event.put("success", true);
            event.put("reason", "");

            // Act
            sagaEventConsumer.onPaymentProcessedResponse(event);

            // Assert
            verify(sagaOrchestrator).onPaymentProcessed(orderId, paymentId, true, "");
        }

        @Test
        @DisplayName("Should call orchestrator with success=false when payment fails")
        void onPaymentProcessedResponse_Failed() {
            // Arrange
            String failureReason = "Insufficient funds";
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("paymentId", null);
            event.put("success", false);
            event.put("reason", failureReason);

            // Act
            sagaEventConsumer.onPaymentProcessedResponse(event);

            // Assert
            verify(sagaOrchestrator).onPaymentProcessed(orderId, null, false, failureReason);
        }

        @Test
        @DisplayName("Should handle null paymentId gracefully")
        void onPaymentProcessedResponse_NullPaymentId() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            // paymentId is not set
            event.put("success", true);
            event.put("reason", "");

            // Act
            sagaEventConsumer.onPaymentProcessedResponse(event);

            // Assert
            verify(sagaOrchestrator).onPaymentProcessed(orderId, null, true, "");
        }

        @Test
        @DisplayName("Should use default values when fields are missing")
        void onPaymentProcessedResponse_MissingFields() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());

            // Act
            sagaEventConsumer.onPaymentProcessedResponse(event);

            // Assert
            verify(sagaOrchestrator).onPaymentProcessed(orderId, null, false, "");
        }
    }

    @Nested
    @DisplayName("onInventoryReleasedResponse Tests")
    class OnInventoryReleasedResponseTests {

        @Test
        @DisplayName("Should log and not throw when inventory released")
        void onInventoryReleasedResponse_Success() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("success", true);

            // Act & Assert - should not throw
            assertThatCode(() -> sagaEventConsumer.onInventoryReleasedResponse(event))
                    .doesNotThrowAnyException();

            // Verify no orchestrator method is called (just logging)
            verifyNoInteractions(sagaOrchestrator);
        }

        @Test
        @DisplayName("Should log and not throw when inventory release fails")
        void onInventoryReleasedResponse_Failed() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("success", false);
            event.put("reason", "Release failed");

            // Act & Assert - should not throw
            assertThatCode(() -> sagaEventConsumer.onInventoryReleasedResponse(event))
                    .doesNotThrowAnyException();
        }
    }

    @Nested
    @DisplayName("onPaymentRefundedResponse Tests")
    class OnPaymentRefundedResponseTests {

        @Test
        @DisplayName("Should log and not throw when payment refunded")
        void onPaymentRefundedResponse_Success() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("paymentId", paymentId.toString());
            event.put("success", true);

            // Act & Assert - should not throw
            assertThatCode(() -> sagaEventConsumer.onPaymentRefundedResponse(event))
                    .doesNotThrowAnyException();

            // Verify no orchestrator method is called (just logging)
            verifyNoInteractions(sagaOrchestrator);
        }

        @Test
        @DisplayName("Should log and not throw when refund fails")
        void onPaymentRefundedResponse_Failed() {
            // Arrange
            Map<String, Object> event = new HashMap<>();
            event.put("orderId", orderId.toString());
            event.put("paymentId", paymentId.toString());
            event.put("success", false);
            event.put("reason", "Refund failed");

            // Act & Assert - should not throw
            assertThatCode(() -> sagaEventConsumer.onPaymentRefundedResponse(event))
                    .doesNotThrowAnyException();
        }
    }
}
