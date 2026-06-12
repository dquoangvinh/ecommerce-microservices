package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.CODConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import com.ecommerce.payment.provider.dto.RefundResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for CODProvider.
 * Tests COD payment initialization, callback processing, and validation.
 */
@ExtendWith(MockitoExtension.class)
class CODProviderTest {

    private static final BigDecimal DEFAULT_MAX_AMOUNT = new BigDecimal("10000000");
    private static final BigDecimal DEFAULT_MIN_AMOUNT = BigDecimal.ZERO;
    private static final BigDecimal DEFAULT_FIXED_FEE = new BigDecimal("20000");
    private static final BigDecimal DEFAULT_FEE_PERCENTAGE = new BigDecimal("1");
    private static final int DEFAULT_AUTO_CANCEL_DAYS = 7;

    private CODConfig codConfig;
    private CODProvider codProvider;

    @BeforeEach
    void setUp() {
        codConfig = new CODConfig();
        codConfig.setEnabled(true);
        codConfig.setMaxAmount(DEFAULT_MAX_AMOUNT);
        codConfig.setMinAmount(DEFAULT_MIN_AMOUNT);
        codConfig.setFixedFee(DEFAULT_FIXED_FEE);
        codConfig.setFeePercentage(DEFAULT_FEE_PERCENTAGE);
        codConfig.setAutoCancelDays(DEFAULT_AUTO_CANCEL_DAYS);
        codConfig.setAllowFirstTimeCustomer(true);

        codProvider = new CODProvider(codConfig);
    }

    @Nested
    @DisplayName("getPaymentMethod()")
    class GetPaymentMethodTests {

        @Test
        @DisplayName("should return COD payment method")
        void shouldReturnCODMethod() {
            assertThat(codProvider.getPaymentMethod())
                    .isEqualTo(Payment.PaymentMethod.COD);
        }
    }

    @Nested
    @DisplayName("initPayment()")
    class InitPaymentTests {

        @Test
        @DisplayName("should initialize COD payment successfully")
        void shouldInitializeCODPaymentSuccessfully() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));
            String clientIp = "127.0.0.1";

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, clientIp, null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getTransactionId()).isNotNull();
            assertThat(response.getTransactionId()).startsWith("COD");
            assertThat(response.getExpiredAt()).isNotNull();
            assertThat(response.getErrorCode()).isNull();
            assertThat(response.getErrorMessage()).isNull();
        }

        @Test
        @DisplayName("should include COD reference in transaction ID")
        void shouldIncludeCODReferenceInTransactionId() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.getTransactionId())
                    .isNotNull()
                    .startsWith("COD")
                    .hasSizeGreaterThan(10);
        }

        @Test
        @DisplayName("should include additional data with fee information")
        void shouldIncludeAdditionalDataWithFeeInfo() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.getAdditionalData()).isNotNull();
            assertThat(response.getAdditionalData()).containsKey("paymentMethod");
            assertThat(response.getAdditionalData().get("paymentMethod")).isEqualTo("COD");
            assertThat(response.getAdditionalData()).containsKey("originalAmount");
            assertThat(response.getAdditionalData()).containsKey("codFee");
            assertThat(response.getAdditionalData()).containsKey("totalAmount");
            assertThat(response.getAdditionalData()).containsKey("instruction");
        }

        @Test
        @DisplayName("should fail when COD is disabled")
        void shouldFailWhenCODDisabled() {
            // Given
            codConfig.setEnabled(false);
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("COD_DISABLED");
            assertThat(response.getErrorMessage()).contains("không khả dụng");
        }

        @Test
        @DisplayName("should fail when amount exceeds max limit")
        void shouldFailWhenAmountExceedsMaxLimit() {
            // Given
            BigDecimal exceedingAmount = DEFAULT_MAX_AMOUNT.add(BigDecimal.ONE);
            Payment payment = createTestPayment(exceedingAmount);

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("COD_MAX_EXCEEDED");
            assertThat(response.getErrorMessage()).contains("vượt quá hạn mức");
        }

        @Test
        @DisplayName("should fail when amount is below min limit")
        void shouldFailWhenAmountBelowMinLimit() {
            // Given
            codConfig.setMinAmount(new BigDecimal("100000"));
            Payment payment = createTestPayment(new BigDecimal("50000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("COD_MIN_NOT_MET");
            assertThat(response.getErrorMessage()).contains("chưa đạt giá trị tối thiểu");
        }

        @Test
        @DisplayName("should succeed when amount equals max limit exactly")
        void shouldSucceedWhenAmountEqualsMaxLimit() {
            // Given
            Payment payment = createTestPayment(DEFAULT_MAX_AMOUNT);

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isTrue();
        }

        @Test
        @DisplayName("should succeed when amount equals min limit exactly")
        void shouldSucceedWhenAmountEqualsMinLimit() {
            // Given
            codConfig.setMinAmount(new BigDecimal("100000"));
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isTrue();
        }

        @Test
        @DisplayName("should set expiration time based on auto-cancel days")
        void shouldSetExpirationTimeBasedOnAutoCancelDays() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.getExpiredAt()).isNotNull();
            // Expiration should be approximately 7 days from now
            long daysDifference = java.time.Duration.between(
                    java.time.Instant.now(),
                    response.getExpiredAt()
            ).toDays();
            assertThat(daysDifference).isBetween(6L, 8L);
        }
    }

    @Nested
    @DisplayName("COD Fee Calculation")
    class CODFeeCalculationTests {

        @Test
        @DisplayName("should calculate fixed fee correctly")
        void shouldCalculateFixedFeeCorrectly() {
            // Given
            codConfig.setFixedFee(new BigDecimal("25000"));
            codConfig.setFeePercentage(BigDecimal.ZERO);
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getAdditionalData().get("codFee")).isEqualTo("25000");
            assertThat(response.getAdditionalData().get("totalAmount")).isEqualTo("525000");
        }

        @Test
        @DisplayName("should calculate percentage fee correctly")
        void shouldCalculatePercentageFeeCorrectly() {
            // Given
            codConfig.setFixedFee(BigDecimal.ZERO);
            codConfig.setFeePercentage(new BigDecimal("2")); // 2%
            Payment payment = createTestPayment(new BigDecimal("1000000")); // 1,000,000 VND

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            // 2% of 1,000,000 = 20,000
            assertThat(response.getAdditionalData().get("codFee")).isEqualTo("20000");
            assertThat(response.getAdditionalData().get("totalAmount")).isEqualTo("1020000");
        }

        @Test
        @DisplayName("should calculate combined fixed and percentage fee")
        void shouldCalculateCombinedFee() {
            // Given
            codConfig.setFixedFee(new BigDecimal("10000")); // 10,000 VND fixed
            codConfig.setFeePercentage(new BigDecimal("1")); // 1%
            Payment payment = createTestPayment(new BigDecimal("500000")); // 500,000 VND

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            // Fixed: 10,000 + Percentage: 1% of 500,000 = 5,000 = Total: 15,000
            assertThat(response.getAdditionalData().get("codFee")).isEqualTo("15000");
            assertThat(response.getAdditionalData().get("totalAmount")).isEqualTo("515000");
        }

        @Test
        @DisplayName("should handle zero fee configuration")
        void shouldHandleZeroFeeConfiguration() {
            // Given
            codConfig.setFixedFee(BigDecimal.ZERO);
            codConfig.setFeePercentage(BigDecimal.ZERO);
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = codProvider.initPayment(payment, "127.0.0.1", null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getAdditionalData().get("codFee")).isEqualTo("0");
            assertThat(response.getAdditionalData().get("totalAmount")).isEqualTo("500000");
        }
    }

    @Nested
    @DisplayName("processCallback()")
    class ProcessCallbackTests {

        @Test
        @DisplayName("should return COMPLETED when status is COLLECTED")
        void shouldReturnCompletedWhenStatusIsCollected() {
            // Given
            Map<String, String> params = createCallbackParams("COLLECTED", "500000");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(response.getPaidAt()).isNotNull();
        }

        @Test
        @DisplayName("should return COMPLETED when status is COMPLETED")
        void shouldReturnCompletedWhenStatusIsCompleted() {
            // Given
            Map<String, String> params = createCallbackParams("COMPLETED", "500000");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }

        @Test
        @DisplayName("should return COMPLETED when status is PAID")
        void shouldReturnCompletedWhenStatusIsPaid() {
            // Given
            Map<String, String> params = createCallbackParams("PAID", "500000");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }

        @Test
        @DisplayName("should return FAILED when status is DELIVERY_FAILED")
        void shouldReturnFailedWhenDeliveryFailed() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            params.put("status", "DELIVERY_FAILED");
            params.put("deliveryNote", "Khách không có ở nhà");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
            assertThat(response.getErrorCode()).isEqualTo("DELIVERY_FAILED");
            assertThat(response.getErrorMessage()).contains("Giao hàng thất bại");
            assertThat(response.getErrorMessage()).contains("Khách không có ở nhà");
        }

        @Test
        @DisplayName("should return FAILED when status is REJECTED")
        void shouldReturnFailedWhenRejected() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            params.put("status", "REJECTED");
            params.put("deliveryNote", "Khách từ chối nhận hàng");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
            assertThat(response.getErrorCode()).isEqualTo("DELIVERY_FAILED");
        }

        @Test
        @DisplayName("should return CANCELLED when status is CANCELLED")
        void shouldReturnCancelledWhenCancelled() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            params.put("status", "CANCELLED");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.CANCELLED);
            assertThat(response.getErrorCode()).isEqualTo("CANCELLED");
            assertThat(response.getErrorMessage()).contains("đã bị hủy");
        }

        @Test
        @DisplayName("should return REFUNDED when status is REFUNDED")
        void shouldReturnRefundedWhenRefunded() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            params.put("status", "REFUNDED");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.REFUNDED);
        }

        @Test
        @DisplayName("should return PENDING for unknown status")
        void shouldReturnPendingForUnknownStatus() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            params.put("status", "UNKNOWN_STATUS");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
        }

        @Test
        @DisplayName("should return PENDING when status is null")
        void shouldReturnPendingWhenStatusIsNull() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            // No status

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
        }

        @Test
        @DisplayName("should parse collected amount from callback")
        void shouldParseCollectedAmount() {
            // Given
            Map<String, String> params = createCallbackParams("COLLECTED", "750000");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAmount()).isEqualByComparingTo(new BigDecimal("750000"));
        }

        @Test
        @DisplayName("should include raw response in result")
        void shouldIncludeRawResponse() {
            // Given
            Map<String, String> params = createCallbackParams("COLLECTED", "500000");

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.getRawResponse()).isNotNull();
            assertThat(response.getRawResponse()).contains("COLLECTED");
        }

        @Test
        @DisplayName("should handle case-insensitive status")
        void shouldHandleCaseInsensitiveStatus() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            params.put("status", "collected"); // lowercase

            // When
            PaymentQueryResponse response = codProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }
    }

    @Nested
    @DisplayName("verifyCallback()")
    class VerifyCallbackTests {

        @Test
        @DisplayName("should return true when source is DELIVERY_SYSTEM")
        void shouldReturnTrueWhenSourceIsDeliverySystem() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("source", "DELIVERY_SYSTEM");

            // When
            boolean result = codProvider.verifyCallback(params);

            // Then
            assertThat(result).isTrue();
        }

        @Test
        @DisplayName("should return true when source is ADMIN")
        void shouldReturnTrueWhenSourceIsAdmin() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("source", "ADMIN");

            // When
            boolean result = codProvider.verifyCallback(params);

            // Then
            assertThat(result).isTrue();
        }

        @Test
        @DisplayName("should return true for case-insensitive source")
        void shouldReturnTrueForCaseInsensitiveSource() {
            // Given
            Map<String, String> paramsLower = new HashMap<>();
            paramsLower.put("source", "delivery_system");

            Map<String, String> paramsMixed = new HashMap<>();
            paramsMixed.put("source", "Admin");

            // When & Then
            assertThat(codProvider.verifyCallback(paramsLower)).isTrue();
            assertThat(codProvider.verifyCallback(paramsMixed)).isTrue();
        }

        @Test
        @DisplayName("should return false when source is invalid")
        void shouldReturnFalseWhenSourceIsInvalid() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("source", "EXTERNAL_API");

            // When
            boolean result = codProvider.verifyCallback(params);

            // Then
            assertThat(result).isFalse();
        }

        @Test
        @DisplayName("should return false when source is missing")
        void shouldReturnFalseWhenSourceIsMissing() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "COD123456789");
            // No source

            // When
            boolean result = codProvider.verifyCallback(params);

            // Then
            assertThat(result).isFalse();
        }

        @Test
        @DisplayName("should return false when source is empty")
        void shouldReturnFalseWhenSourceIsEmpty() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("source", "");

            // When
            boolean result = codProvider.verifyCallback(params);

            // Then
            assertThat(result).isFalse();
        }
    }

    @Nested
    @DisplayName("queryPayment()")
    class QueryPaymentTests {

        @Test
        @DisplayName("should return PENDING status (COD uses callbacks)")
        void shouldReturnPendingStatus() {
            // Given
            String transactionId = "COD123456789";

            // When
            PaymentQueryResponse response = codProvider.queryPayment(transactionId);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getTransactionId()).isEqualTo(transactionId);
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
        }
    }

    @Nested
    @DisplayName("refund()")
    class RefundTests {

        @Test
        @DisplayName("should always return failure for COD refunds")
        void shouldAlwaysReturnFailureForCODRefunds() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));
            BigDecimal refundAmount = new BigDecimal("500000");
            String reason = "Customer requested refund";

            // When
            RefundResponse response = codProvider.refund(payment, refundAmount, reason);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("MANUAL_REFUND_REQUIRED");
            assertThat(response.getErrorMessage()).contains("xử lý thủ công");
        }

        @Test
        @DisplayName("should not support automatic refund")
        void shouldNotSupportAutomaticRefund() {
            // When & Then
            assertThat(codProvider.supportsRefund()).isFalse();
        }
    }

    // Helper methods

    private Payment createTestPayment(BigDecimal amount) {
        return Payment.builder()
                .id(UUID.randomUUID())
                .orderId(UUID.randomUUID())
                .userId(UUID.randomUUID())
                .amount(amount)
                .currency("VND")
                .method(Payment.PaymentMethod.COD)
                .status(Payment.PaymentStatus.PENDING)
                .build();
    }

    private Map<String, String> createCallbackParams(String status, String collectedAmount) {
        Map<String, String> params = new HashMap<>();
        params.put("transactionId", "COD" + System.currentTimeMillis());
        params.put("status", status);
        params.put("collectedAmount", collectedAmount);
        params.put("collectorId", "SHIPPER_001");
        params.put("source", "DELIVERY_SYSTEM");
        return params;
    }
}
