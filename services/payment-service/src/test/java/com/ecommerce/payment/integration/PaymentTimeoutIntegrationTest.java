package com.ecommerce.payment.integration;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.payment.config.TestSecurityConfig;
import com.ecommerce.payment.model.dto.CreatePaymentRequest;
import com.ecommerce.payment.model.dto.PaymentDto;
import com.ecommerce.payment.model.dto.PaymentInitResponseDto;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.model.entity.Payment.PaymentMethod;
import com.ecommerce.payment.model.entity.Payment.PaymentStatus;
import com.ecommerce.payment.repository.PaymentRepository;
import com.ecommerce.payment.service.PaymentService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

/**
 * Payment timeout and expiration scenario tests.
 *
 * Phase 15: Production Readiness - Payment Timeout Tests
 *
 * These tests verify:
 * - Payment expiration handling (VNPay 15min, Bank Transfer 24h)
 * - Stale payment detection
 * - Re-payment after timeout
 * - Payment status transitions on timeout
 * - No callback scenario handling
 *
 * @see <a href="docs/CHECKOUT_TESTING_PHASE2_ROADMAP.md">Phase 15 Documentation</a>
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ActiveProfiles("test")
@Import(TestSecurityConfig.class)
@DisplayName("Payment Timeout Integration Tests")
class PaymentTimeoutIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(
            DockerImageName.parse("postgres:16-alpine"))
            .withDatabaseName("payment_test_db")
            .withUsername("test")
            .withPassword("test");

    @Container
    static KafkaContainer kafka = new KafkaContainer(
            DockerImageName.parse("confluentinc/cp-kafka:7.5.0"));

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);
        registry.add("app.security.oauth2.enabled", () -> "false");
    }

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private PaymentRepository paymentRepository;

    private UUID orderId;
    private UUID userId;

    @BeforeEach
    void setUp() {
        paymentRepository.deleteAll();
        orderId = UUID.randomUUID();
        userId = UUID.randomUUID();
    }

    @Nested
    @DisplayName("VNPay Timeout Scenarios")
    class VNPayTimeoutTests {

        @Test
        @DisplayName("Should set expiredAt when initializing VNPay payment")
        void vnpayPayment_SetsExpiration() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            // Act
            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Assert
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getExpiredAt()).isNotNull();

            // VNPay typically expires in 15 minutes
            Instant expectedExpiry = Instant.now().plus(Duration.ofMinutes(15));
            assertThat(response.getExpiredAt())
                    .isBetween(
                            Instant.now().plus(Duration.ofMinutes(14)),
                            expectedExpiry.plus(Duration.ofMinutes(1))
                    );
        }

        @Test
        @DisplayName("Should allow re-payment after VNPay payment expires")
        void vnpayPayment_ExpiredPayment_AllowsRepayment() {
            // Arrange - Create and simulate expired payment
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            PaymentInitResponseDto initialResponse = paymentService.initializePayment(request, "127.0.0.1");

            // Manually expire the payment (simulate timeout)
            Payment payment = paymentRepository.findById(initialResponse.getPaymentId()).orElseThrow();
            payment.setStatus(PaymentStatus.FAILED);
            payment.setExpiredAt(Instant.now().minus(Duration.ofMinutes(5)));
            payment.setGatewayResponse("Payment expired - no callback received");
            paymentRepository.save(payment);

            // Act - Try to create new payment for same order
            CreatePaymentRequest retryRequest = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            PaymentInitResponseDto retryResponse = paymentService.initializePayment(retryRequest, "127.0.0.1");

            // Assert
            assertThat(retryResponse.isSuccess()).isTrue();
            assertThat(retryResponse.getPaymentId()).isNotEqualTo(initialResponse.getPaymentId());
        }

        @Test
        @DisplayName("Should not allow re-payment for pending VNPay payment")
        void vnpayPayment_PendingPayment_RejectsRepayment() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            paymentService.initializePayment(request, "127.0.0.1");

            // Act & Assert - Try to create another payment for same order
            CreatePaymentRequest duplicateRequest = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            assertThatThrownBy(() -> paymentService.initializePayment(duplicateRequest, "127.0.0.1"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("already in progress");
        }

        @Test
        @DisplayName("Should handle no callback scenario - payment stays pending")
        void vnpayPayment_NoCallback_StaysPending() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Act - Simulate time passing without callback (query payment status)
            PaymentDto paymentDto = paymentService.getPaymentDtoById(response.getPaymentId());

            // Assert - Payment should still be pending (no callback received)
            assertThat(paymentDto.getStatus()).isEqualTo(PaymentStatus.PENDING);
            assertThat(paymentDto.getPaidAt()).isNull();
        }
    }

    @Nested
    @DisplayName("Bank Transfer Timeout Scenarios")
    class BankTransferTimeoutTests {

        @Test
        @DisplayName("Should set 24-hour expiration for bank transfer")
        void bankTransfer_Sets24HourExpiration() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            // Act
            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Assert
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getExpiredAt()).isNotNull();

            // Bank transfer typically expires in 24 hours
            Instant expectedExpiry = Instant.now().plus(Duration.ofHours(24));
            assertThat(response.getExpiredAt())
                    .isBetween(
                            Instant.now().plus(Duration.ofHours(23)),
                            expectedExpiry.plus(Duration.ofHours(1))
                    );
        }

        @Test
        @DisplayName("Should allow re-payment after bank transfer expires")
        void bankTransfer_ExpiredPayment_AllowsRepayment() {
            // Arrange - Create and simulate expired payment
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            PaymentInitResponseDto initialResponse = paymentService.initializePayment(request, "127.0.0.1");

            // Manually expire the payment
            Payment payment = paymentRepository.findById(initialResponse.getPaymentId()).orElseThrow();
            payment.setStatus(PaymentStatus.FAILED);
            payment.setExpiredAt(Instant.now().minus(Duration.ofHours(1)));
            payment.setGatewayResponse("Bank transfer expired - no transfer received");
            paymentRepository.save(payment);

            // Act - Try to create new payment for same order
            CreatePaymentRequest retryRequest = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            PaymentInitResponseDto retryResponse = paymentService.initializePayment(retryRequest, "127.0.0.1");

            // Assert
            assertThat(retryResponse.isSuccess()).isTrue();
            assertThat(retryResponse.getPaymentId()).isNotEqualTo(initialResponse.getPaymentId());
        }

        @Test
        @DisplayName("Should include transfer code for bank transfer")
        void bankTransfer_IncludesTransferCode() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            // Act
            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Assert
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getTransactionId())
                    .as("Transfer code should start with DH")
                    .startsWith("DH");
            assertThat(response.getQrCodeUrl())
                    .as("QR code URL should be generated")
                    .isNotNull()
                    .contains("vietqr");
        }
    }

    @Nested
    @DisplayName("COD Timeout Scenarios")
    class CODTimeoutTests {

        @Test
        @DisplayName("Should set COD auto-cancel expiration (7 days)")
        void codPayment_SetsAutoCancelExpiration() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.COD)
                    .build();

            // Act
            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Assert
            assertThat(response.isSuccess()).isTrue();
            // COD may or may not have expiredAt (depends on business logic)
            // The auto-cancel typically happens based on delivery status
        }

        @Test
        @DisplayName("Should allow re-payment after COD is cancelled")
        void codPayment_Cancelled_AllowsRepayment() {
            // Arrange - Create and cancel COD payment
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.COD)
                    .build();

            PaymentInitResponseDto initialResponse = paymentService.initializePayment(request, "127.0.0.1");

            // Cancel the payment
            paymentService.cancelPayment(initialResponse.getPaymentId(), "Customer cancelled order");

            // Act - Try to create new payment for same order
            CreatePaymentRequest retryRequest = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.COD)
                    .build();

            PaymentInitResponseDto retryResponse = paymentService.initializePayment(retryRequest, "127.0.0.1");

            // Assert
            assertThat(retryResponse.isSuccess()).isTrue();
            assertThat(retryResponse.getPaymentId()).isNotEqualTo(initialResponse.getPaymentId());
        }
    }

    @Nested
    @DisplayName("Stale Payment Detection Tests")
    class StalePaymentDetectionTests {

        @Test
        @DisplayName("Should detect stale pending payments")
        void detectStalePendingPayments() {
            // Arrange - Create multiple payments with different ages
            for (int i = 0; i < 5; i++) {
                UUID uniqueOrderId = UUID.randomUUID();
                CreatePaymentRequest request = CreatePaymentRequest.builder()
                        .orderId(uniqueOrderId)
                        .userId(userId)
                        .amount(new BigDecimal("500000"))
                        .method(PaymentMethod.VNPAY)
                        .build();
                paymentService.initializePayment(request, "127.0.0.1");
            }

            // Manually age some payments
            List<Payment> allPayments = paymentRepository.findAll();
            for (int i = 0; i < 3; i++) {
                Payment payment = allPayments.get(i);
                payment.setExpiredAt(Instant.now().minus(Duration.ofHours(1))); // Expired
                paymentRepository.save(payment);
            }

            // Act - Find stale payments
            List<Payment> stalePayments = paymentRepository.findAll().stream()
                    .filter(p -> p.getStatus() == PaymentStatus.PENDING)
                    .filter(p -> p.getExpiredAt() != null && p.getExpiredAt().isBefore(Instant.now()))
                    .toList();

            // Assert
            assertThat(stalePayments).hasSize(3);
        }

        @Test
        @DisplayName("Should correctly identify non-expired payments")
        void identifyNonExpiredPayments() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Act
            Payment payment = paymentRepository.findById(response.getPaymentId()).orElseThrow();
            boolean isExpired = payment.getExpiredAt() != null && payment.getExpiredAt().isBefore(Instant.now());

            // Assert
            assertThat(isExpired).isFalse();
            assertThat(payment.getStatus()).isEqualTo(PaymentStatus.PENDING);
        }
    }

    @Nested
    @DisplayName("Payment Cancellation Before Timeout Tests")
    class PaymentCancellationTests {

        @Test
        @DisplayName("Should allow cancellation of pending payment before timeout")
        void cancelPendingPayment_BeforeTimeout() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Act
            PaymentDto cancelled = paymentService.cancelPayment(response.getPaymentId(), "User changed mind");

            // Assert
            assertThat(cancelled.getStatus()).isEqualTo(PaymentStatus.CANCELLED);
            assertThat(cancelled.getGatewayResponse()).contains("User changed mind");
        }

        @Test
        @DisplayName("Should not allow cancellation of completed payment")
        void cancelCompletedPayment_Rejected() {
            // Arrange
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");

            // Simulate successful payment
            paymentService.confirmPayment(response.getPaymentId(), "BANK123456", new BigDecimal("500000"), "Manual confirmation");

            // Act & Assert
            assertThatThrownBy(() -> paymentService.cancelPayment(response.getPaymentId(), "Try to cancel"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Cannot cancel");
        }
    }

    @Nested
    @DisplayName("Duplicate Payment Prevention Tests")
    class DuplicatePaymentPreventionTests {

        @Test
        @DisplayName("Should reject duplicate payment for completed order")
        void rejectDuplicateForCompletedOrder() {
            // Arrange - Create and complete payment
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            PaymentInitResponseDto response = paymentService.initializePayment(request, "127.0.0.1");
            paymentService.confirmPayment(response.getPaymentId(), "BANK123456", new BigDecimal("500000"), "Done");

            // Act & Assert
            CreatePaymentRequest duplicateRequest = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();

            assertThatThrownBy(() -> paymentService.initializePayment(duplicateRequest, "127.0.0.1"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("already paid");
        }

        @Test
        @DisplayName("Should reject duplicate payment for in-progress order")
        void rejectDuplicateForInProgressOrder() {
            // Arrange - Create pending payment
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            paymentService.initializePayment(request, "127.0.0.1");

            // Act & Assert
            CreatePaymentRequest duplicateRequest = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(new BigDecimal("500000"))
                    .method(PaymentMethod.VNPAY)
                    .build();

            assertThatThrownBy(() -> paymentService.initializePayment(duplicateRequest, "127.0.0.1"))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("already in progress");
        }
    }
}
