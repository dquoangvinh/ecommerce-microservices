package com.ecommerce.payment.integration;

import com.ecommerce.payment.config.TestSecurityConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.repository.PaymentRepository;
import tools.jackson.databind.ObjectMapper;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.support.serializer.JsonDeserializer;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for Kafka event publishing in Payment Service.
 * Verifies that payment status changes trigger correct Kafka events.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@Import(TestSecurityConfig.class)
class PaymentKafkaEventTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(
            DockerImageName.parse("postgres:16-alpine"))
            .withDatabaseName("payment_kafka_test_db")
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
    private MockMvc mockMvc;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private ObjectMapper objectMapper;

    private Consumer<String, Map<String, Object>> kafkaConsumer;

    private static final UUID TEST_USER_ID = UUID.randomUUID();

    /**
     * Creates a JWT authentication post processor for USER role.
     */
    private static RequestPostProcessor userJwt() {
        return jwt()
                .jwt(builder -> builder
                        .subject(TEST_USER_ID.toString())
                        .claim("preferred_username", "testuser")
                        .claim("realm_access", Map.of("roles", List.of("USER"))))
                .authorities(new SimpleGrantedAuthority("ROLE_USER"));
    }

    @BeforeEach
    void setUp() {
        // Create Kafka consumer for testing
        Map<String, Object> consumerProps = new HashMap<>();
        consumerProps.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers());
        consumerProps.put(ConsumerConfig.GROUP_ID_CONFIG, "test-consumer-" + UUID.randomUUID());
        consumerProps.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        consumerProps.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        consumerProps.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, JsonDeserializer.class);
        consumerProps.put(JsonDeserializer.TRUSTED_PACKAGES, "*");

        ConsumerFactory<String, Map<String, Object>> cf = new DefaultKafkaConsumerFactory<>(
                consumerProps,
                new StringDeserializer(),
                new JsonDeserializer<>(Map.class, objectMapper, false)
        );

        kafkaConsumer = cf.createConsumer();
        kafkaConsumer.subscribe(Arrays.asList(
                "payment.processed.response",
                "payment.failed.response",
                "payment.refunded.response"
        ));
    }

    @AfterEach
    void tearDown() {
        if (kafkaConsumer != null) {
            kafkaConsumer.close();
        }
    }

    @Test
    @DisplayName("should send payment.processed.response event when VNPay callback succeeds")
    void shouldSendPaymentProcessedEventOnSuccessfulCallback() throws Exception {
        // Given - create a pending payment
        UUID orderId = UUID.randomUUID();
        String transactionId = generateTransactionId();

        Payment payment = Payment.builder()
                .orderId(orderId)
                .userId(UUID.randomUUID())
                .amount(new BigDecimal("500000"))
                .currency("VND")
                .method(Payment.PaymentMethod.VNPAY)
                .status(Payment.PaymentStatus.PENDING)
                .transactionId(transactionId)
                .build();
        paymentRepository.save(payment);

        // When - process successful callback
        Map<String, String> params = buildVNPayCallbackParams(transactionId, "00", "50000000");
        String queryString = buildQueryString(params);

        mockMvc.perform(get("/api/v1/webhooks/vnpay?" + queryString))
                .andExpect(status().isOk());

        // Then - verify Kafka event was sent
        await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
            ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

            boolean foundEvent = false;
            for (ConsumerRecord<String, Map<String, Object>> record : records) {
                if ("payment.processed.response".equals(record.topic()) &&
                    orderId.toString().equals(record.key())) {
                    foundEvent = true;
                    Map<String, Object> event = record.value();
                    assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                    assertThat(event.get("success")).isEqualTo(true);
                    assertThat(event.get("status")).isEqualTo("COMPLETED");
                }
            }
            assertThat(foundEvent).isTrue();
        });
    }

    @Test
    @DisplayName("should send payment.failed.response event when VNPay callback fails")
    void shouldSendPaymentFailedEventOnFailedCallback() throws Exception {
        // Given
        UUID orderId = UUID.randomUUID();
        String transactionId = generateTransactionId();

        Payment payment = Payment.builder()
                .orderId(orderId)
                .userId(UUID.randomUUID())
                .amount(new BigDecimal("200000"))
                .currency("VND")
                .method(Payment.PaymentMethod.VNPAY)
                .status(Payment.PaymentStatus.PENDING)
                .transactionId(transactionId)
                .build();
        paymentRepository.save(payment);

        // When - process failed callback (code 24 = user cancelled)
        Map<String, String> params = buildVNPayCallbackParams(transactionId, "24", "20000000");
        String queryString = buildQueryString(params);

        mockMvc.perform(get("/api/v1/webhooks/vnpay?" + queryString))
                .andExpect(status().isOk());

        // Then - verify Kafka failure event was sent
        await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
            ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

            boolean foundEvent = false;
            for (ConsumerRecord<String, Map<String, Object>> record : records) {
                if ("payment.failed.response".equals(record.topic()) &&
                    orderId.toString().equals(record.key())) {
                    foundEvent = true;
                    Map<String, Object> event = record.value();
                    assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                    assertThat(event.get("success")).isEqualTo(false);
                    assertThat(event.get("status")).isEqualTo("FAILED");
                }
            }
            assertThat(foundEvent).isTrue();
        });
    }

    @Test
    @DisplayName("should send payment.failed.response event when payment is cancelled")
    void shouldSendPaymentFailedEventOnCancellation() throws Exception {
        // Given
        UUID orderId = UUID.randomUUID();
        Payment payment = Payment.builder()
                .orderId(orderId)
                .userId(UUID.randomUUID())
                .amount(new BigDecimal("150000"))
                .currency("VND")
                .method(Payment.PaymentMethod.VNPAY)
                .status(Payment.PaymentStatus.PENDING)
                .build();
        Payment saved = paymentRepository.save(payment);

        // When - cancel payment with JWT authentication
        mockMvc.perform(post("/api/v1/payments/{id}/cancel", saved.getId())
                        .with(userJwt())
                        .param("reason", "User requested"))
                .andExpect(status().isOk());

        // Then - verify Kafka cancellation event was sent
        await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
            ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

            boolean foundEvent = false;
            for (ConsumerRecord<String, Map<String, Object>> record : records) {
                if ("payment.failed.response".equals(record.topic()) &&
                    orderId.toString().equals(record.key())) {
                    foundEvent = true;
                    Map<String, Object> event = record.value();
                    assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                    assertThat(event.get("success")).isEqualTo(false);
                    assertThat(event.get("status")).isEqualTo("CANCELLED");
                }
            }
            assertThat(foundEvent).isTrue();
        });
    }

    // ==================== Phase 4: COD Kafka Event Tests ====================

    @Nested
    @DisplayName("COD Kafka Event Tests")
    class CODKafkaEventTests {

        @Test
        @DisplayName("Task 4.1: should send payment.processed.response event when COD is collected")
        void shouldSendPaymentProcessedEventOnCODCollected() throws Exception {
            // Given - create a pending COD payment
            UUID orderId = UUID.randomUUID();
            String codReference = generateCODReference();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("350000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(codReference)
                    .build();
            paymentRepository.save(payment);

            // Build COD callback
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "COLLECTED");
            callbackParams.put("collectedAmount", "350000");
            callbackParams.put("collectorId", "SHIPPER_001");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When - process COD collected callback
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify Kafka payment.processed.response event was sent
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

                boolean foundEvent = false;
                for (ConsumerRecord<String, Map<String, Object>> record : records) {
                    if ("payment.processed.response".equals(record.topic()) &&
                        orderId.toString().equals(record.key())) {
                        foundEvent = true;
                        Map<String, Object> event = record.value();
                        assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                        assertThat(event.get("success")).isEqualTo(true);
                        assertThat(event.get("status")).isEqualTo("COMPLETED");
                    }
                }
                assertThat(foundEvent).isTrue();
            });
        }

        @Test
        @DisplayName("Task 4.2: should send payment.failed.response event when COD delivery fails")
        void shouldSendPaymentFailedEventOnCODDeliveryFailed() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            String codReference = generateCODReference();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("200000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(codReference)
                    .build();
            paymentRepository.save(payment);

            // Build COD failure callback
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "DELIVERY_FAILED");
            callbackParams.put("deliveryNote", "Khách không có nhà");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify Kafka payment.failed.response event was sent
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

                boolean foundEvent = false;
                for (ConsumerRecord<String, Map<String, Object>> record : records) {
                    if ("payment.failed.response".equals(record.topic()) &&
                        orderId.toString().equals(record.key())) {
                        foundEvent = true;
                        Map<String, Object> event = record.value();
                        assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                        assertThat(event.get("success")).isEqualTo(false);
                        assertThat(event.get("status")).isEqualTo("FAILED");
                    }
                }
                assertThat(foundEvent).isTrue();
            });
        }

        @Test
        @DisplayName("should send payment.failed.response event when COD is cancelled")
        void shouldSendPaymentFailedEventOnCODCancelled() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            String codReference = generateCODReference();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("180000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(codReference)
                    .build();
            paymentRepository.save(payment);

            // Build COD cancelled callback
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "CANCELLED");
            callbackParams.put("deliveryNote", "Khách hủy đơn");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify Kafka event
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

                boolean foundEvent = false;
                for (ConsumerRecord<String, Map<String, Object>> record : records) {
                    if ("payment.failed.response".equals(record.topic()) &&
                        orderId.toString().equals(record.key())) {
                        foundEvent = true;
                        Map<String, Object> event = record.value();
                        assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                        assertThat(event.get("success")).isEqualTo(false);
                        assertThat(event.get("status")).isEqualTo("CANCELLED");
                    }
                }
                assertThat(foundEvent).isTrue();
            });
        }
    }

    // ==================== Phase 4: Bank Transfer Kafka Event Tests ====================

    @Nested
    @DisplayName("Bank Transfer Kafka Event Tests")
    class BankTransferKafkaEventTests {

        @Test
        @DisplayName("Task 4.3: should send payment.processed.response event when BankTransfer completes")
        void shouldSendPaymentProcessedEventOnBankTransferCompleted() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            String transferCode = generateBankTransferCode();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("1000000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            // Build bank transfer callback
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "COMPLETED");
            callbackParams.put("bankTransactionNo", "VCB" + System.currentTimeMillis());
            callbackParams.put("amount", "1000000");
            callbackParams.put("source", "BANK_WEBHOOK");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify Kafka payment.processed.response event
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

                boolean foundEvent = false;
                for (ConsumerRecord<String, Map<String, Object>> record : records) {
                    if ("payment.processed.response".equals(record.topic()) &&
                        orderId.toString().equals(record.key())) {
                        foundEvent = true;
                        Map<String, Object> event = record.value();
                        assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                        assertThat(event.get("success")).isEqualTo(true);
                        assertThat(event.get("status")).isEqualTo("COMPLETED");
                    }
                }
                assertThat(foundEvent).isTrue();
            });
        }

        @Test
        @DisplayName("Task 4.4: should send payment.failed.response event when BankTransfer fails")
        void shouldSendPaymentFailedEventOnBankTransferFailed() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            String transferCode = generateBankTransferCode();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("750000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            // Build bank transfer failure callback
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "FAILED");
            callbackParams.put("source", "BANK_WEBHOOK");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify Kafka payment.failed.response event
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

                boolean foundEvent = false;
                for (ConsumerRecord<String, Map<String, Object>> record : records) {
                    if ("payment.failed.response".equals(record.topic()) &&
                        orderId.toString().equals(record.key())) {
                        foundEvent = true;
                        Map<String, Object> event = record.value();
                        assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                        assertThat(event.get("success")).isEqualTo(false);
                        assertThat(event.get("status")).isEqualTo("FAILED");
                    }
                }
                assertThat(foundEvent).isTrue();
            });
        }

        @Test
        @DisplayName("should send payment.processed.response event when BankTransfer is confirmed by admin")
        void shouldSendPaymentProcessedEventOnAdminConfirmation() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            String transferCode = generateBankTransferCode();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("2000000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            // Build admin confirmation callback
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "COMPLETED");
            callbackParams.put("bankTransactionNo", "MANUAL_" + System.currentTimeMillis());
            callbackParams.put("amount", "2000000");
            callbackParams.put("source", "ADMIN");
            callbackParams.put("verifiedBy", "admin@company.com");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify Kafka event
            await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
                ConsumerRecords<String, Map<String, Object>> records = kafkaConsumer.poll(Duration.ofMillis(500));

                boolean foundEvent = false;
                for (ConsumerRecord<String, Map<String, Object>> record : records) {
                    if ("payment.processed.response".equals(record.topic()) &&
                        orderId.toString().equals(record.key())) {
                        foundEvent = true;
                        Map<String, Object> event = record.value();
                        assertThat(event.get("orderId")).isEqualTo(orderId.toString());
                        assertThat(event.get("success")).isEqualTo(true);
                        assertThat(event.get("status")).isEqualTo("COMPLETED");
                    }
                }
                assertThat(foundEvent).isTrue();
            });
        }
    }

    // ==================== Helper Methods ====================

    /**
     * Generate COD reference for testing.
     */
    private String generateCODReference() {
        long timestamp = System.currentTimeMillis() / 1000;
        String shortUuid = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "COD" + timestamp + shortUuid;
    }

    /**
     * Generate Bank Transfer code for testing.
     */
    private String generateBankTransferCode() {
        String shortId = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        long timestamp = System.currentTimeMillis() / 1000;
        return "DH" + shortId + timestamp;
    }

    private String generateTransactionId() {
        return String.format("%016d", System.nanoTime() % 10000000000000000L);
    }

    private Map<String, String> buildVNPayCallbackParams(String txnRef, String responseCode, String amount) {
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_Amount", amount);
        params.put("vnp_BankCode", "NCB");
        params.put("vnp_ResponseCode", responseCode);
        params.put("vnp_TxnRef", txnRef);
        params.put("vnp_TransactionNo", "14234567");
        params.put("vnp_TransactionStatus", responseCode);
        // Add vnp_PayDate - required for paidAt field (format: yyyyMMddHHmmss)
        params.put("vnp_PayDate", java.time.format.DateTimeFormatter
                .ofPattern("yyyyMMddHHmmss")
                .withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh"))
                .format(java.time.Instant.now()));

        String hash = calculateVNPayHash(params, "TESTHASHSECRET123456789012345678");
        params.put("vnp_SecureHash", hash);

        return params;
    }

    private String buildQueryString(Map<String, String> params) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            if (sb.length() > 0) {
                sb.append("&");
            }
            sb.append(java.net.URLEncoder.encode(entry.getKey(), java.nio.charset.StandardCharsets.UTF_8))
              .append("=")
              .append(java.net.URLEncoder.encode(entry.getValue(), java.nio.charset.StandardCharsets.UTF_8));
        }
        return sb.toString();
    }

    private String calculateVNPayHash(Map<String, String> params, String secretKey) {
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
                            .append(java.net.URLEncoder.encode(entry.getValue(),
                                    java.nio.charset.StandardCharsets.US_ASCII));
                }
            }

            javax.crypto.Mac hmac = javax.crypto.Mac.getInstance("HmacSHA512");
            javax.crypto.spec.SecretKeySpec secretKeySpec = new javax.crypto.spec.SecretKeySpec(
                    secretKey.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA512");
            hmac.init(secretKeySpec);
            byte[] hash = hmac.doFinal(hashData.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));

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
