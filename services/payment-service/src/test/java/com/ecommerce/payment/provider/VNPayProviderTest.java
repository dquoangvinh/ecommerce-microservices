package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.VNPayConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for VNPayProvider.
 * Tests payment URL generation, signature verification, and callback processing.
 */
@ExtendWith(MockitoExtension.class)
class VNPayProviderTest {

    private static final String TEST_TMN_CODE = "TESTCODE";
    private static final String TEST_HASH_SECRET = "TESTHASHSECRET123456789012345678";
    private static final String TEST_PAY_URL = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    private static final String TEST_RETURN_URL = "http://localhost:3000/payment/vnpay/callback";

    private VNPayConfig vnPayConfig;
    private VNPayProvider vnPayProvider;

    @BeforeEach
    void setUp() {
        vnPayConfig = new VNPayConfig();
        vnPayConfig.setTmnCode(TEST_TMN_CODE);
        vnPayConfig.setHashSecret(TEST_HASH_SECRET);
        vnPayConfig.setPayUrl(TEST_PAY_URL);
        vnPayConfig.setReturnUrl(TEST_RETURN_URL);
        vnPayConfig.setVersion("2.1.0");
        vnPayConfig.setCommand("pay");
        vnPayConfig.setCurrCode("VND");
        vnPayConfig.setLocale("vn");
        vnPayConfig.setExpireMinutes(15);

        vnPayProvider = new VNPayProvider(vnPayConfig);
    }

    @Nested
    @DisplayName("getPaymentMethod()")
    class GetPaymentMethodTests {

        @Test
        @DisplayName("should return VNPAY payment method")
        void shouldReturnVNPayMethod() {
            assertThat(vnPayProvider.getPaymentMethod())
                    .isEqualTo(Payment.PaymentMethod.VNPAY);
        }
    }

    @Nested
    @DisplayName("initPayment()")
    class InitPaymentTests {

        @Test
        @DisplayName("should generate payment URL successfully")
        void shouldGeneratePaymentUrlSuccessfully() {
            // Given
            Payment payment = createTestPayment();
            String clientIp = "127.0.0.1";

            // When
            PaymentInitResponse response = vnPayProvider.initPayment(payment, clientIp, null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getTransactionId()).isNotNull();
            assertThat(response.getTransactionId()).hasSize(16);
            assertThat(response.getPaymentUrl()).isNotNull();
            assertThat(response.getPaymentUrl()).startsWith(TEST_PAY_URL);
            assertThat(response.getPaymentUrl()).contains("vnp_SecureHash=");
            assertThat(response.getExpiredAt()).isNotNull();
        }

        @Test
        @DisplayName("should use custom return URL when provided")
        void shouldUseCustomReturnUrl() {
            // Given
            Payment payment = createTestPayment();
            String clientIp = "127.0.0.1";
            String customReturnUrl = "https://custom.example.com/callback";

            // When
            PaymentInitResponse response = vnPayProvider.initPayment(payment, clientIp, customReturnUrl);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getPaymentUrl()).contains(URLEncoder.encode(customReturnUrl, StandardCharsets.US_ASCII));
        }

        @Test
        @DisplayName("should use default return URL when not provided")
        void shouldUseDefaultReturnUrl() {
            // Given
            Payment payment = createTestPayment();
            String clientIp = "127.0.0.1";

            // When
            PaymentInitResponse response = vnPayProvider.initPayment(payment, clientIp, null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getPaymentUrl()).contains(URLEncoder.encode(TEST_RETURN_URL, StandardCharsets.US_ASCII));
        }

        @Test
        @DisplayName("should convert amount to VNPay format (multiply by 100)")
        void shouldConvertAmountCorrectly() {
            // Given
            Payment payment = createTestPayment();
            payment.setAmount(new BigDecimal("100000")); // 100,000 VND
            String clientIp = "127.0.0.1";

            // When
            PaymentInitResponse response = vnPayProvider.initPayment(payment, clientIp, null);

            // Then
            assertThat(response.isSuccess()).isTrue();
            // 100000 * 100 = 10000000
            assertThat(response.getPaymentUrl()).contains("vnp_Amount=10000000");
        }

        @Test
        @DisplayName("should include all required VNPay parameters")
        void shouldIncludeAllRequiredParameters() {
            // Given
            Payment payment = createTestPayment();
            String clientIp = "192.168.1.1";

            // When
            PaymentInitResponse response = vnPayProvider.initPayment(payment, clientIp, null);

            // Then
            String paymentUrl = response.getPaymentUrl();
            assertThat(paymentUrl).contains("vnp_Version=");
            assertThat(paymentUrl).contains("vnp_Command=");
            assertThat(paymentUrl).contains("vnp_TmnCode=" + TEST_TMN_CODE);
            assertThat(paymentUrl).contains("vnp_Amount=");
            assertThat(paymentUrl).contains("vnp_CurrCode=VND");
            assertThat(paymentUrl).contains("vnp_TxnRef=");
            assertThat(paymentUrl).contains("vnp_OrderInfo=");
            assertThat(paymentUrl).contains("vnp_Locale=vn");
            assertThat(paymentUrl).contains("vnp_IpAddr=" + clientIp);
            assertThat(paymentUrl).contains("vnp_CreateDate=");
            assertThat(paymentUrl).contains("vnp_ExpireDate=");
        }
    }

    @Nested
    @DisplayName("verifyCallback()")
    class VerifyCallbackTests {

        @Test
        @DisplayName("should return false when vnp_SecureHash is missing")
        void shouldReturnFalseWhenSecureHashMissing() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "123456");
            // No vnp_SecureHash

            // When
            boolean result = vnPayProvider.verifyCallback(params);

            // Then
            assertThat(result).isFalse();
        }

        @Test
        @DisplayName("should return true when signature is valid")
        void shouldReturnTrueWhenSignatureValid() {
            // Given
            Map<String, String> params = new TreeMap<>();
            params.put("vnp_Amount", "10000000");
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "1234567890123456");
            params.put("vnp_TransactionNo", "14234567");

            // Calculate valid hash
            String hash = calculateHash(params, TEST_HASH_SECRET);
            params.put("vnp_SecureHash", hash);

            // When
            boolean result = vnPayProvider.verifyCallback(params);

            // Then
            assertThat(result).isTrue();
        }

        @Test
        @DisplayName("should return false when signature is invalid")
        void shouldReturnFalseWhenSignatureInvalid() {
            // Given
            Map<String, String> params = new TreeMap<>();
            params.put("vnp_Amount", "10000000");
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "1234567890123456");
            params.put("vnp_SecureHash", "invalidhash123456789");

            // When
            boolean result = vnPayProvider.verifyCallback(params);

            // Then
            assertThat(result).isFalse();
        }

        @Test
        @DisplayName("should ignore vnp_SecureHashType in hash calculation")
        void shouldIgnoreSecureHashType() {
            // Given
            Map<String, String> params = new TreeMap<>();
            params.put("vnp_Amount", "10000000");
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "1234567890123456");

            // Calculate hash without SecureHashType
            String hash = calculateHash(params, TEST_HASH_SECRET);

            // Add SecureHashType after hash calculation
            params.put("vnp_SecureHashType", "SHA512");
            params.put("vnp_SecureHash", hash);

            // When
            boolean result = vnPayProvider.verifyCallback(params);

            // Then
            assertThat(result).isTrue();
        }
    }

    @Nested
    @DisplayName("processCallback()")
    class ProcessCallbackTests {

        @Test
        @DisplayName("should return success when response code is 00")
        void shouldReturnSuccessWhenResponseCodeIs00() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "1234567890123456");
            params.put("vnp_Amount", "10000000");
            params.put("vnp_BankCode", "NCB");
            params.put("vnp_TransactionNo", "14234567");

            // When
            PaymentQueryResponse response = vnPayProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(response.getTransactionId()).isEqualTo("1234567890123456");
            assertThat(response.getBankCode()).isEqualTo("NCB");
            assertThat(response.getPaidAmount()).isEqualByComparingTo(new BigDecimal("100000"));
        }

        @Test
        @DisplayName("should return failure when response code is not 00")
        void shouldReturnFailureWhenResponseCodeIsNot00() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("vnp_ResponseCode", "24"); // User cancelled
            params.put("vnp_TxnRef", "1234567890123456");

            // When
            PaymentQueryResponse response = vnPayProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
            assertThat(response.getErrorCode()).isEqualTo("24");
            assertThat(response.getErrorMessage()).contains("hủy giao dịch");
        }

        @Test
        @DisplayName("should handle insufficient balance error")
        void shouldHandleInsufficientBalanceError() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("vnp_ResponseCode", "51");
            params.put("vnp_TxnRef", "1234567890123456");

            // When
            PaymentQueryResponse response = vnPayProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("51");
            assertThat(response.getErrorMessage()).contains("không đủ số dư");
        }

        @Test
        @DisplayName("should parse paid amount correctly")
        void shouldParsePaidAmountCorrectly() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "1234567890123456");
            params.put("vnp_Amount", "50000000"); // 500,000 VND * 100

            // When
            PaymentQueryResponse response = vnPayProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAmount())
                    .isEqualByComparingTo(new BigDecimal("500000"));
        }

        @Test
        @DisplayName("should include raw response in result")
        void shouldIncludeRawResponse() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("vnp_ResponseCode", "00");
            params.put("vnp_TxnRef", "1234567890123456");

            // When
            PaymentQueryResponse response = vnPayProvider.processCallback(params);

            // Then
            assertThat(response.getRawResponse()).isNotNull();
            assertThat(response.getRawResponse()).contains("vnp_ResponseCode");
        }
    }

    @Nested
    @DisplayName("queryPayment()")
    class QueryPaymentTests {

        @Test
        @DisplayName("should return pending status (VNPay uses callbacks)")
        void shouldReturnPendingStatus() {
            // Given
            String transactionId = "1234567890123456";

            // When
            PaymentQueryResponse response = vnPayProvider.queryPayment(transactionId);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getTransactionId()).isEqualTo(transactionId);
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
        }
    }

    // Helper methods

    private Payment createTestPayment() {
        return Payment.builder()
                .id(UUID.randomUUID())
                .orderId(UUID.randomUUID())
                .userId(UUID.randomUUID())
                .amount(new BigDecimal("500000"))
                .currency("VND")
                .method(Payment.PaymentMethod.VNPAY)
                .status(Payment.PaymentStatus.PENDING)
                .build();
    }

    /**
     * Calculate HMAC-SHA512 hash for testing signature verification.
     * Matches the algorithm used in VNPayProvider.
     */
    private String calculateHash(Map<String, String> params, String secretKey) {
        try {
            Map<String, String> sortedParams = new TreeMap<>(params);
            StringBuilder hashData = new StringBuilder();

            for (Map.Entry<String, String> entry : sortedParams.entrySet()) {
                if (entry.getValue() != null && !entry.getValue().isEmpty()) {
                    if (hashData.length() > 0) {
                        hashData.append('&');
                    }
                    hashData.append(entry.getKey())
                            .append('=')
                            .append(URLEncoder.encode(entry.getValue(), StandardCharsets.US_ASCII));
                }
            }

            Mac hmac = Mac.getInstance("HmacSHA512");
            SecretKeySpec secretKeySpec = new SecretKeySpec(
                    secretKey.getBytes(StandardCharsets.UTF_8), "HmacSHA512");
            hmac.init(secretKeySpec);
            byte[] hash = hmac.doFinal(hashData.toString().getBytes(StandardCharsets.UTF_8));

            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (Exception e) {
            throw new RuntimeException("Failed to calculate hash", e);
        }
    }
}
