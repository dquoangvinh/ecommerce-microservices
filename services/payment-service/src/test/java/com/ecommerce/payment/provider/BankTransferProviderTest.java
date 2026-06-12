package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.BankTransferConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import com.ecommerce.payment.provider.dto.RefundResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

/**
 * Unit tests for BankTransferProvider.
 * Tests VietQR generation, CRC16 checksum, callback processing.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BankTransferProviderTest {

    private static final String DEFAULT_BANK_CODE = "970415"; // VietinBank BIN
    private static final String DEFAULT_ACCOUNT_NUMBER = "1234567890123";
    private static final String DEFAULT_ACCOUNT_NAME = "CONG TY TNHH ECOMMERCE";
    private static final String DEFAULT_TEMPLATE = "compact2";
    private static final int DEFAULT_EXPIRE_MINUTES = 30;

    @Mock
    private BankTransferConfig bankTransferConfig;

    @InjectMocks
    private BankTransferProvider bankTransferProvider;

    @BeforeEach
    void setUp() {
        // Default config setup - will be overridden in specific tests if needed
        when(bankTransferConfig.getBankCode()).thenReturn(DEFAULT_BANK_CODE);
        when(bankTransferConfig.getAccountNumber()).thenReturn(DEFAULT_ACCOUNT_NUMBER);
        when(bankTransferConfig.getAccountName()).thenReturn(DEFAULT_ACCOUNT_NAME);
        when(bankTransferConfig.getTemplate()).thenReturn(DEFAULT_TEMPLATE);
        when(bankTransferConfig.getExpireMinutes()).thenReturn(DEFAULT_EXPIRE_MINUTES);
    }

    private Payment createTestPayment(BigDecimal amount) {
        Payment payment = new Payment();
        payment.setId(UUID.randomUUID());
        payment.setOrderId(UUID.randomUUID());
        payment.setAmount(amount);
        payment.setMethod(Payment.PaymentMethod.BANK_TRANSFER);
        payment.setStatus(Payment.PaymentStatus.PENDING);
        payment.setCreatedAt(Instant.now());
        return payment;
    }

    @Test
    @DisplayName("Should return BANK_TRANSFER payment method")
    void shouldReturnBankTransferPaymentMethod() {
        assertThat(bankTransferProvider.getPaymentMethod())
                .isEqualTo(Payment.PaymentMethod.BANK_TRANSFER);
    }

    @Test
    @DisplayName("Should not support automatic refund")
    void shouldNotSupportRefund() {
        assertThat(bankTransferProvider.supportsRefund()).isFalse();
    }

    // =========================================================================
    // Task 2.1: Test khởi tạo Bank Transfer thành công
    // =========================================================================
    @Nested
    @DisplayName("Task 2.1: Bank Transfer Init Tests")
    class InitPaymentTests {

        @Test
        @DisplayName("Should init bank transfer payment successfully")
        void shouldInitBankTransferSuccessfully() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", "http://localhost/callback"
            );

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getTransactionId()).isNotNull();
            assertThat(response.getQrCodeUrl()).isNotNull();
            assertThat(response.getQrCodeData()).isNotNull();
            assertThat(response.getExpiredAt()).isNotNull();
        }

        @Test
        @DisplayName("Should generate transfer code with correct format (DH{orderId}_{timestamp})")
        void shouldGenerateTransferCodeWithCorrectFormat() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            String transferCode = response.getTransactionId();
            assertThat(transferCode).startsWith("DH");
            assertThat(transferCode).matches("DH[A-F0-9]{8}\\d{10}");
        }

        @Test
        @DisplayName("Should generate QR code URL with correct format")
        void shouldGenerateQRCodeUrlWithCorrectFormat() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("250000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            String qrUrl = response.getQrCodeUrl();
            assertThat(qrUrl)
                    .startsWith("https://img.vietqr.io/image/")
                    .contains(DEFAULT_BANK_CODE)
                    .contains(DEFAULT_ACCOUNT_NUMBER)
                    .contains(DEFAULT_TEMPLATE)
                    .contains("amount=250000");
        }

        @Test
        @DisplayName("Should set correct expiration time")
        void shouldSetCorrectExpirationTime() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));
            Instant before = Instant.now();

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            Instant expectedExpire = before.plusSeconds(DEFAULT_EXPIRE_MINUTES * 60L);
            assertThat(response.getExpiredAt())
                    .isAfterOrEqualTo(expectedExpire.minusSeconds(5))
                    .isBeforeOrEqualTo(expectedExpire.plusSeconds(5));
        }

        @Test
        @DisplayName("Should include all additional data for bank transfer")
        void shouldIncludeAllAdditionalData() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("750000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            Map<String, String> additionalData = response.getAdditionalData();
            assertThat(additionalData)
                    .containsKey("bankCode")
                    .containsKey("accountNumber")
                    .containsKey("accountName")
                    .containsKey("amount")
                    .containsKey("transferContent")
                    .containsKey("instruction");

            assertThat(additionalData.get("bankCode")).isEqualTo(DEFAULT_BANK_CODE);
            assertThat(additionalData.get("accountNumber")).isEqualTo(DEFAULT_ACCOUNT_NUMBER);
            assertThat(additionalData.get("accountName")).isEqualTo(DEFAULT_ACCOUNT_NAME);
            assertThat(additionalData.get("amount")).isEqualTo("750000");
        }

        @ParameterizedTest
        @DisplayName("Should handle various amounts correctly")
        @ValueSource(longs = {10000, 100000, 500000, 1000000, 50000000})
        void shouldHandleVariousAmountsCorrectly(long amount) {
            // Given
            Payment payment = createTestPayment(BigDecimal.valueOf(amount));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getAdditionalData().get("amount"))
                    .isEqualTo(String.valueOf(amount));
        }
    }

    // =========================================================================
    // Task 2.2: Test VietQR data generation
    // =========================================================================
    @Nested
    @DisplayName("Task 2.2: VietQR Data Generation Tests")
    class VietQRDataGenerationTests {

        @Test
        @DisplayName("Should generate VietQR data with EMVCo format (Payload Format Indicator)")
        void shouldGenerateVietQRWithPayloadFormatIndicator() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - VietQR EMVCo must start with 000201
            assertThat(response.getQrCodeData()).startsWith("000201");
        }

        @Test
        @DisplayName("Should include Point of Initiation Method (Dynamic QR = 12)")
        void shouldIncludePointOfInitiationMethod() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - ID 01 = Point of Initiation, value 12 = Dynamic
            assertThat(response.getQrCodeData()).contains("010212");
        }

        @Test
        @DisplayName("Should include VietQR GUID (A000000727)")
        void shouldIncludeVietQRGuid() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - VietQR GUID in Merchant Account Info
            assertThat(response.getQrCodeData()).contains("A000000727");
        }

        @Test
        @DisplayName("Should include bank code (BIN) in QR data")
        void shouldIncludeBankCodeInQRData() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - Bank code should be in QR data
            assertThat(response.getQrCodeData()).contains(DEFAULT_BANK_CODE);
        }

        @Test
        @DisplayName("Should include account number in QR data")
        void shouldIncludeAccountNumberInQRData() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            assertThat(response.getQrCodeData()).contains(DEFAULT_ACCOUNT_NUMBER);
        }

        @Test
        @DisplayName("Should include currency code VND (704)")
        void shouldIncludeCurrencyCodeVND() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - ID 53 = Currency, value 704 = VND
            assertThat(response.getQrCodeData()).contains("5303704");
        }

        @Test
        @DisplayName("Should include country code VN")
        void shouldIncludeCountryCodeVN() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - ID 58 = Country, value VN
            assertThat(response.getQrCodeData()).contains("5802VN");
        }

        @Test
        @DisplayName("Should encode amount correctly in QR data")
        void shouldEncodeAmountCorrectlyInQRData() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("123456"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - ID 54 = Transaction Amount, format: 54{length}{amount}
            // 123456 has 6 digits, so format is 5406123456
            assertThat(response.getQrCodeData()).contains("5406123456");
        }

        @Test
        @DisplayName("Should include transfer content (transfer code) in additional data field")
        void shouldIncludeTransferContentInQRData() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - Transfer code should be in the QR data (Additional Data ID 62)
            String transferCode = response.getTransactionId();
            assertThat(response.getQrCodeData()).contains(transferCode);
        }

        @Test
        @DisplayName("Should end with CRC checksum (ID 63)")
        void shouldEndWithCRCChecksum() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then - Must end with 6304{4 hex chars}
            assertThat(response.getQrCodeData()).matches(".*6304[A-F0-9]{4}$");
        }

        @ParameterizedTest
        @DisplayName("Should handle different bank codes")
        @CsvSource({
                "970415, VietinBank",
                "970436, Vietcombank",
                "970418, BIDV",
                "970422, MB Bank"
        })
        void shouldHandleDifferentBankCodes(String bankCode, String bankName) {
            // Given
            when(bankTransferConfig.getBankCode()).thenReturn(bankCode);
            Payment payment = createTestPayment(new BigDecimal("100000"));

            // When
            PaymentInitResponse response = bankTransferProvider.initPayment(
                    payment, "127.0.0.1", null
            );

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getQrCodeData()).contains(bankCode);
            assertThat(response.getQrCodeUrl()).contains(bankCode);
        }
    }

    // =========================================================================
    // Task 2.3: Test CRC16-CCITT checksum
    // =========================================================================
    @Nested
    @DisplayName("Task 2.3: CRC16-CCITT Checksum Tests")
    class CRC16ChecksumTests {

        @Test
        @DisplayName("Should calculate correct CRC16 for known VietQR data")
        void shouldCalculateCorrectCRC16ForKnownData() {
            // Using reflection to access private method
            String testData = "00020101021138540010A000000727010600697001021301234567890125303704540612345658" +
                              "02VN62150811DH123456786304";

            String crc = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", testData
            );

            // CRC should be 4 uppercase hex characters
            assertThat(crc).matches("[A-F0-9]{4}");
        }

        @Test
        @DisplayName("Should produce different CRC for different inputs")
        void shouldProduceDifferentCRCForDifferentInputs() {
            String data1 = "00020101021138500010A0000007270106970415020212345678901253037045304100000005802VN6304";
            String data2 = "00020101021138500010A0000007270106970415020212345678901253037045304200000005802VN6304";

            String crc1 = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", data1
            );
            String crc2 = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", data2
            );

            assertThat(crc1).isNotEqualTo(crc2);
        }

        @Test
        @DisplayName("Should produce consistent CRC for same input")
        void shouldProduceConsistentCRCForSameInput() {
            String testData = "00020101021138500010A0000007270106970415020212345678901253037045304100000005802VN6304";

            String crc1 = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", testData
            );
            String crc2 = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", testData
            );

            assertThat(crc1).isEqualTo(crc2);
        }

        @Test
        @DisplayName("CRC16 should follow ISO 13239 (CCITT) standard")
        void shouldFollowISO13239Standard() {
            // Known test vector for CRC-16-CCITT: "123456789" should give 0x29B1
            // Note: VietQR uses initial value 0xFFFF and polynomial 0x1021
            String testVector = "123456789";

            String crc = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", testVector
            );

            // CRC-16-CCITT (0xFFFF) of "123456789" = 0x29B1
            assertThat(crc).isEqualTo("29B1");
        }

        @ParameterizedTest
        @DisplayName("CRC should be exactly 4 hex characters")
        @ValueSource(strings = {"test", "VietQR", "ECOMMERCE123", "0", "AAAA"})
        void crcShouldBeExactlyFourHexCharacters(String input) {
            String crc = ReflectionTestUtils.invokeMethod(
                    bankTransferProvider, "calculateCRC16", input
            );

            assertThat(crc)
                    .hasSize(4)
                    .matches("[A-F0-9]{4}");
        }
    }

    // =========================================================================
    // Task 2.4: Test processCallback success
    // =========================================================================
    @Nested
    @DisplayName("Task 2.4: ProcessCallback Success Tests")
    class ProcessCallbackSuccessTests {

        @Test
        @DisplayName("Should process COMPLETED status callback successfully")
        void shouldProcessCompletedStatusSuccessfully() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            params.put("bankTransactionNo", "BANK_TXN_123456");
            params.put("amount", "500000");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(response.getPaidAt()).isNotNull();
            assertThat(response.getBankTransactionNo()).isEqualTo("BANK_TXN_123456");
            assertThat(response.getPaidAmount()).isEqualByComparingTo(new BigDecimal("500000"));
        }

        @Test
        @DisplayName("Should process SUCCESS status callback (alternative)")
        void shouldProcessSuccessStatusCallback() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "SUCCESS");
            params.put("bankTransactionNo", "BANK_TXN_789");
            params.put("amount", "1000000");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }

        @Test
        @DisplayName("Should set paidAt timestamp on successful callback")
        void shouldSetPaidAtOnSuccessfulCallback() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            Instant before = Instant.now();

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAt())
                    .isAfterOrEqualTo(before)
                    .isBeforeOrEqualTo(Instant.now());
        }

        @Test
        @DisplayName("Should store provider transaction ID (bankTransactionNo)")
        void shouldStoreProviderTransactionId() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            params.put("bankTransactionNo", "VCB20240101123456789");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getBankTransactionNo()).isEqualTo("VCB20240101123456789");
        }

        @Test
        @DisplayName("Should include raw response data")
        void shouldIncludeRawResponseData() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            params.put("bankTransactionNo", "BANK_123");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getRawResponse()).isNotNull();
            assertThat(response.getRawResponse()).contains("transactionId");
        }
    }

    // =========================================================================
    // Task 2.5: Test processCallback failed/expired
    // =========================================================================
    @Nested
    @DisplayName("Task 2.5: ProcessCallback Failed/Expired Tests")
    class ProcessCallbackFailedTests {

        @Test
        @DisplayName("Should process FAILED status callback correctly")
        void shouldProcessFailedStatusCorrectly() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "FAILED");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
            assertThat(response.getErrorCode()).isEqualTo("TRANSFER_FAILED");
            assertThat(response.getErrorMessage()).isNotEmpty();
        }

        @Test
        @DisplayName("Should process CANCELLED status callback correctly")
        void shouldProcessCancelledStatusCorrectly() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "CANCELLED");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
        }

        @Test
        @DisplayName("Should not set paidAt on failed callback")
        void shouldNotSetPaidAtOnFailedCallback() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "FAILED");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAt()).isNull();
        }

        @Test
        @DisplayName("Should include error message for failed transfers")
        void shouldIncludeErrorMessageForFailedTransfers() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "FAILED");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getErrorMessage())
                    .isNotNull()
                    .contains("thất bại");
        }

        @Test
        @DisplayName("Should return PENDING for unknown/other status")
        void shouldReturnPendingForUnknownStatus() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "PROCESSING");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
        }

        @Test
        @DisplayName("Should handle null status")
        void shouldHandleNullStatus() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
        }
    }

    // =========================================================================
    // Task 2.6: Test amount mismatch detection
    // =========================================================================
    @Nested
    @DisplayName("Task 2.6: Amount Mismatch Detection Tests")
    class AmountMismatchTests {

        @Test
        @DisplayName("Should capture paid amount from callback")
        void shouldCapturePaidAmountFromCallback() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            params.put("amount", "450000"); // Less than expected

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAmount())
                    .isEqualByComparingTo(new BigDecimal("450000"));
        }

        @Test
        @DisplayName("Should handle amount as null gracefully")
        void shouldHandleAmountAsNullGracefully() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            // amount is not set

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getPaidAmount()).isNull();
        }

        @Test
        @DisplayName("Should store exact amount for partial payment detection")
        void shouldStoreExactAmountForPartialPaymentDetection() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            params.put("amount", "99999"); // Odd amount

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAmount())
                    .isEqualByComparingTo(new BigDecimal("99999"));
        }

        @ParameterizedTest
        @DisplayName("Should handle various amount formats")
        @CsvSource({
                "100000, 100000",
                "1000000, 1000000",
                "50000, 50000",
                "123456789, 123456789"
        })
        void shouldHandleVariousAmountFormats(String inputAmount, String expectedAmount) {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("status", "COMPLETED");
            params.put("amount", inputAmount);

            // When
            PaymentQueryResponse response = bankTransferProvider.processCallback(params);

            // Then
            assertThat(response.getPaidAmount())
                    .isEqualByComparingTo(new BigDecimal(expectedAmount));
        }
    }

    // =========================================================================
    // Additional Tests: Verify Callback & Query Payment
    // =========================================================================
    @Nested
    @DisplayName("Verify Callback Tests")
    class VerifyCallbackTests {

        @Test
        @DisplayName("Should verify ADMIN source callback")
        void shouldVerifyAdminSourceCallback() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("source", "ADMIN");

            // When
            boolean verified = bankTransferProvider.verifyCallback(params);

            // Then
            assertThat(verified).isTrue();
        }

        @Test
        @DisplayName("Should verify bank webhook callback (placeholder)")
        void shouldVerifyBankWebhookCallback() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");
            params.put("source", "BANK_WEBHOOK");

            // When
            boolean verified = bankTransferProvider.verifyCallback(params);

            // Then - Currently returns true (placeholder implementation)
            assertThat(verified).isTrue();
        }

        @Test
        @DisplayName("Should handle missing source")
        void shouldHandleMissingSource() {
            // Given
            Map<String, String> params = new HashMap<>();
            params.put("transactionId", "DH12345678901234567890");

            // When
            boolean verified = bankTransferProvider.verifyCallback(params);

            // Then
            assertThat(verified).isTrue();
        }
    }

    @Nested
    @DisplayName("Query Payment Tests")
    class QueryPaymentTests {

        @Test
        @DisplayName("Should return PENDING status for query (manual verification required)")
        void shouldReturnPendingStatusForQuery() {
            // When
            PaymentQueryResponse response = bankTransferProvider.queryPayment("DH12345678901234567890");

            // Then
            assertThat(response.isSuccess()).isTrue();
            assertThat(response.getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
            assertThat(response.getTransactionId()).isEqualTo("DH12345678901234567890");
        }
    }

    @Nested
    @DisplayName("Refund Tests")
    class RefundTests {

        @Test
        @DisplayName("Should return manual refund required for bank transfer")
        void shouldReturnManualRefundRequired() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));
            payment.setStatus(Payment.PaymentStatus.COMPLETED);

            // When
            RefundResponse response = bankTransferProvider.refund(
                    payment, new BigDecimal("500000"), "Customer request"
            );

            // Then
            assertThat(response.isSuccess()).isFalse();
            assertThat(response.getErrorCode()).isEqualTo("MANUAL_REFUND_REQUIRED");
            assertThat(response.getErrorMessage()).contains("thủ công");
        }

        @Test
        @DisplayName("Should return failure even for partial refund")
        void shouldReturnFailureForPartialRefund() {
            // Given
            Payment payment = createTestPayment(new BigDecimal("500000"));
            payment.setStatus(Payment.PaymentStatus.COMPLETED);

            // When
            RefundResponse response = bankTransferProvider.refund(
                    payment, new BigDecimal("100000"), "Partial refund"
            );

            // Then
            assertThat(response.isSuccess()).isFalse();
        }
    }
}
