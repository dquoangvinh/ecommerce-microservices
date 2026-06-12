package com.ecommerce.payment.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.payment.mapper.PaymentMapper;
import com.ecommerce.payment.model.dto.CreatePaymentRequest;
import com.ecommerce.payment.model.dto.PaymentDto;
import com.ecommerce.payment.model.dto.PaymentInitResponseDto;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.PaymentProvider;
import com.ecommerce.payment.provider.PaymentProviderFactory;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import com.ecommerce.payment.repository.PaymentRepository;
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
import org.springframework.kafka.core.KafkaTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.*;

/**
 * Unit tests for PaymentService.
 * Tests payment initialization, callback processing, and status management.
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private PaymentMapper paymentMapper;

    @Mock
    private PaymentProviderFactory providerFactory;

    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @Mock
    private PaymentProvider paymentProvider;

    @InjectMocks
    private PaymentService paymentService;

    @Captor
    private ArgumentCaptor<Payment> paymentCaptor;

    private UUID testOrderId;
    private UUID testUserId;
    private UUID testPaymentId;

    @BeforeEach
    void setUp() {
        testOrderId = UUID.randomUUID();
        testUserId = UUID.randomUUID();
        testPaymentId = UUID.randomUUID();
    }

    @Nested
    @DisplayName("initializePayment()")
    class InitializePaymentTests {

        @Test
        @DisplayName("should initialize payment successfully")
        void shouldInitializePaymentSuccessfully() {
            // Given
            CreatePaymentRequest request = createPaymentRequest();
            String clientIp = "127.0.0.1";
            Payment savedPayment = createPayment(Payment.PaymentStatus.PENDING);

            given(paymentRepository.findByOrderId(testOrderId)).willReturn(Optional.empty());
            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentRepository.save(any(Payment.class))).willReturn(savedPayment);
            given(paymentProvider.initPayment(any(), eq(clientIp), anyString()))
                    .willReturn(PaymentInitResponse.builder()
                            .success(true)
                            .transactionId("TXN123456")
                            .paymentUrl("https://vnpay.vn/pay?txn=123")
                            .expiredAt(Instant.now().plusSeconds(900))
                            .build());

            // When
            PaymentInitResponseDto response = paymentService.initializePayment(request, clientIp);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getPaymentUrl()).isNotNull();
            assertThat(response.getTransactionId()).isEqualTo("TXN123456");

            verify(paymentRepository, times(2)).save(any(Payment.class));
        }

        @Test
        @DisplayName("should throw exception when order already paid")
        void shouldThrowExceptionWhenOrderAlreadyPaid() {
            // Given
            CreatePaymentRequest request = createPaymentRequest();
            Payment existingPayment = createPayment(Payment.PaymentStatus.COMPLETED);

            given(paymentRepository.findByOrderId(testOrderId)).willReturn(Optional.of(existingPayment));

            // When/Then
            assertThatThrownBy(() -> paymentService.initializePayment(request, "127.0.0.1"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("already paid");

            verify(paymentRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw exception when payment already in progress")
        void shouldThrowExceptionWhenPaymentInProgress() {
            // Given
            CreatePaymentRequest request = createPaymentRequest();
            Payment existingPayment = createPayment(Payment.PaymentStatus.PENDING);

            given(paymentRepository.findByOrderId(testOrderId)).willReturn(Optional.of(existingPayment));

            // When/Then
            assertThatThrownBy(() -> paymentService.initializePayment(request, "127.0.0.1"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("already in progress");
        }

        @Test
        @DisplayName("should set payment status to FAILED when provider fails")
        void shouldSetFailedStatusWhenProviderFails() {
            // Given
            CreatePaymentRequest request = createPaymentRequest();
            String clientIp = "127.0.0.1";
            Payment savedPayment = createPayment(Payment.PaymentStatus.PENDING);

            given(paymentRepository.findByOrderId(testOrderId)).willReturn(Optional.empty());
            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentRepository.save(any(Payment.class))).willReturn(savedPayment);
            given(paymentProvider.initPayment(any(), eq(clientIp), anyString()))
                    .willReturn(PaymentInitResponse.failure("PROVIDER_ERROR", "Connection timeout"));

            // When
            PaymentInitResponseDto response = paymentService.initializePayment(request, clientIp);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("PROVIDER_ERROR");
            assertThat(response.getErrorMessage()).isEqualTo("Connection timeout");

            verify(paymentRepository, times(2)).save(paymentCaptor.capture());
            Payment lastSavedPayment = paymentCaptor.getAllValues().get(1);
            assertThat(lastSavedPayment.getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
        }

        @Test
        @DisplayName("should use default currency when not provided")
        void shouldUseDefaultCurrencyWhenNotProvided() {
            // Given
            CreatePaymentRequest request = createPaymentRequest();
            request.setCurrency(null);
            String clientIp = "127.0.0.1";
            Payment savedPayment = createPayment(Payment.PaymentStatus.PENDING);

            given(paymentRepository.findByOrderId(testOrderId)).willReturn(Optional.empty());
            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentRepository.save(any(Payment.class))).willReturn(savedPayment);
            given(paymentProvider.initPayment(any(), eq(clientIp), any()))
                    .willReturn(PaymentInitResponse.builder().success(true).transactionId("TXN123").build());

            // When
            paymentService.initializePayment(request, clientIp);

            // Then - save is called twice: once for initial save, once after provider response
            verify(paymentRepository, times(2)).save(paymentCaptor.capture());
            // First save should have the default currency
            assertThat(paymentCaptor.getAllValues().get(0).getCurrency()).isEqualTo("VND");
        }
    }

    @Nested
    @DisplayName("processCallback()")
    class ProcessCallbackTests {

        @Test
        @DisplayName("should process successful callback")
        void shouldProcessSuccessfulCallback() {
            // Given
            Map<String, String> params = createCallbackParams("00");
            Payment payment = createPayment(Payment.PaymentStatus.PENDING);
            payment.setTransactionId("TXN123456");
            PaymentDto paymentDto = createPaymentDto();

            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentProvider.verifyCallback(params)).willReturn(true);
            given(paymentProvider.processCallback(params))
                    .willReturn(PaymentQueryResponse.builder()
                            .success(true)
                            .transactionId("TXN123456")
                            .status(Payment.PaymentStatus.COMPLETED)
                            .paidAmount(new BigDecimal("500000"))
                            .build());
            given(paymentRepository.findByTransactionId("TXN123456")).willReturn(Optional.of(payment));
            given(paymentRepository.save(any(Payment.class))).willReturn(payment);
            given(paymentMapper.toDto(any(Payment.class))).willReturn(paymentDto);

            // When
            PaymentDto result = paymentService.processCallback(Payment.PaymentMethod.VNPAY, params);

            // Then
            assertThat(result).isNotNull();
            verify(paymentRepository).save(paymentCaptor.capture());
            assertThat(paymentCaptor.getValue().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            verify(kafkaTemplate).send(eq("payment.processed.response"), anyString(), any());
        }

        @Test
        @DisplayName("should throw exception when signature is invalid")
        void shouldThrowExceptionWhenSignatureInvalid() {
            // Given
            Map<String, String> params = createCallbackParams("00");

            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentProvider.verifyCallback(params)).willReturn(false);

            // When/Then
            assertThatThrownBy(() -> paymentService.processCallback(Payment.PaymentMethod.VNPAY, params))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Invalid callback signature");

            verify(paymentRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw exception when payment not found")
        void shouldThrowExceptionWhenPaymentNotFound() {
            // Given
            Map<String, String> params = createCallbackParams("00");

            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentProvider.verifyCallback(params)).willReturn(true);
            given(paymentProvider.processCallback(params))
                    .willReturn(PaymentQueryResponse.builder()
                            .transactionId("UNKNOWN_TXN")
                            .build());
            given(paymentRepository.findByTransactionId("UNKNOWN_TXN")).willReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> paymentService.processCallback(Payment.PaymentMethod.VNPAY, params))
                    .isInstanceOf(ResourceNotFoundException.class);
        }

        @Test
        @DisplayName("should send failure event when payment fails")
        void shouldSendFailureEventWhenPaymentFails() {
            // Given
            Map<String, String> params = createCallbackParams("24"); // Cancelled
            Payment payment = createPayment(Payment.PaymentStatus.PENDING);
            payment.setTransactionId("TXN123456");
            PaymentDto paymentDto = createPaymentDto();

            given(providerFactory.getProvider(Payment.PaymentMethod.VNPAY)).willReturn(paymentProvider);
            given(paymentProvider.verifyCallback(params)).willReturn(true);
            given(paymentProvider.processCallback(params))
                    .willReturn(PaymentQueryResponse.builder()
                            .success(false)
                            .transactionId("TXN123456")
                            .status(Payment.PaymentStatus.FAILED)
                            .errorCode("24")
                            .errorMessage("User cancelled")
                            .build());
            given(paymentRepository.findByTransactionId("TXN123456")).willReturn(Optional.of(payment));
            given(paymentRepository.save(any(Payment.class))).willReturn(payment);
            given(paymentMapper.toDto(any(Payment.class))).willReturn(paymentDto);

            // When
            paymentService.processCallback(Payment.PaymentMethod.VNPAY, params);

            // Then
            verify(kafkaTemplate).send(eq("payment.failed.response"), anyString(), any());
        }
    }

    @Nested
    @DisplayName("cancelPayment()")
    class CancelPaymentTests {

        @Test
        @DisplayName("should cancel pending payment")
        void shouldCancelPendingPayment() {
            // Given
            Payment payment = createPayment(Payment.PaymentStatus.PENDING);
            PaymentDto paymentDto = createPaymentDto();

            given(paymentRepository.findById(testPaymentId)).willReturn(Optional.of(payment));
            given(paymentRepository.save(any(Payment.class))).willReturn(payment);
            given(paymentMapper.toDto(any(Payment.class))).willReturn(paymentDto);

            // When
            PaymentDto result = paymentService.cancelPayment(testPaymentId, "User requested");

            // Then
            verify(paymentRepository).save(paymentCaptor.capture());
            assertThat(paymentCaptor.getValue().getStatus()).isEqualTo(Payment.PaymentStatus.CANCELLED);
            verify(kafkaTemplate).send(eq("payment.failed.response"), anyString(), any());
        }

        @Test
        @DisplayName("should throw exception when cancelling completed payment")
        void shouldThrowExceptionWhenCancellingCompletedPayment() {
            // Given
            Payment payment = createPayment(Payment.PaymentStatus.COMPLETED);

            given(paymentRepository.findById(testPaymentId)).willReturn(Optional.of(payment));

            // When/Then
            assertThatThrownBy(() -> paymentService.cancelPayment(testPaymentId, "User requested"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Cannot cancel");

            verify(paymentRepository, never()).save(any());
        }
    }

    @Nested
    @DisplayName("confirmPayment()")
    class ConfirmPaymentTests {

        @Test
        @DisplayName("should confirm pending payment manually")
        void shouldConfirmPendingPayment() {
            // Given
            Payment payment = createPayment(Payment.PaymentStatus.PENDING);
            PaymentDto paymentDto = createPaymentDto();

            given(paymentRepository.findById(testPaymentId)).willReturn(Optional.of(payment));
            given(paymentRepository.save(any(Payment.class))).willReturn(payment);
            given(paymentMapper.toDto(any(Payment.class))).willReturn(paymentDto);

            // When
            PaymentDto result = paymentService.confirmPayment(
                    testPaymentId, "BANK_TXN_123", new BigDecimal("500000"), "Manual confirmation");

            // Then
            verify(paymentRepository).save(paymentCaptor.capture());
            Payment savedPayment = paymentCaptor.getValue();
            assertThat(savedPayment.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(savedPayment.getProviderTransactionId()).isEqualTo("BANK_TXN_123");
            assertThat(savedPayment.getPaidAt()).isNotNull();
            verify(kafkaTemplate).send(eq("payment.processed.response"), anyString(), any());
        }

        @Test
        @DisplayName("should throw exception when payment already completed")
        void shouldThrowExceptionWhenAlreadyCompleted() {
            // Given
            Payment payment = createPayment(Payment.PaymentStatus.COMPLETED);

            given(paymentRepository.findById(testPaymentId)).willReturn(Optional.of(payment));

            // When/Then
            assertThatThrownBy(() -> paymentService.confirmPayment(testPaymentId, null, null, null))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("already completed");
        }
    }

    @Nested
    @DisplayName("getPaymentById()")
    class GetPaymentByIdTests {

        @Test
        @DisplayName("should return payment when found")
        void shouldReturnPaymentWhenFound() {
            // Given
            Payment payment = createPayment(Payment.PaymentStatus.COMPLETED);

            given(paymentRepository.findById(testPaymentId)).willReturn(Optional.of(payment));

            // When
            Payment result = paymentService.getPaymentById(testPaymentId);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getId()).isEqualTo(testPaymentId);
        }

        @Test
        @DisplayName("should throw exception when not found")
        void shouldThrowExceptionWhenNotFound() {
            // Given
            given(paymentRepository.findById(testPaymentId)).willReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> paymentService.getPaymentById(testPaymentId))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
    }

    // Helper methods

    private CreatePaymentRequest createPaymentRequest() {
        CreatePaymentRequest request = new CreatePaymentRequest();
        request.setOrderId(testOrderId);
        request.setUserId(testUserId);
        request.setAmount(new BigDecimal("500000"));
        request.setCurrency("VND");
        request.setMethod(Payment.PaymentMethod.VNPAY);
        request.setReturnUrl("http://localhost:3000/callback");
        return request;
    }

    private Payment createPayment(Payment.PaymentStatus status) {
        return Payment.builder()
                .id(testPaymentId)
                .orderId(testOrderId)
                .userId(testUserId)
                .amount(new BigDecimal("500000"))
                .currency("VND")
                .method(Payment.PaymentMethod.VNPAY)
                .status(status)
                .build();
    }

    private PaymentDto createPaymentDto() {
        return PaymentDto.builder()
                .id(testPaymentId)
                .orderId(testOrderId)
                .userId(testUserId)
                .amount(new BigDecimal("500000"))
                .currency("VND")
                .method(Payment.PaymentMethod.VNPAY)
                .status(Payment.PaymentStatus.COMPLETED)
                .build();
    }

    private Map<String, String> createCallbackParams(String responseCode) {
        Map<String, String> params = new HashMap<>();
        params.put("vnp_ResponseCode", responseCode);
        params.put("vnp_TxnRef", "TXN123456");
        params.put("vnp_Amount", "50000000");
        params.put("vnp_SecureHash", "somehash");
        return params;
    }
}
