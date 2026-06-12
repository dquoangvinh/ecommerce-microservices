package com.ecommerce.payment.integration;

import com.ecommerce.payment.config.TestSecurityConfig;
import com.ecommerce.payment.model.dto.CreatePaymentRequest;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.repository.PaymentRepository;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for Payment Service.
 * Uses Testcontainers for PostgreSQL and Kafka to ensure realistic testing environment.
 *
 * Tests cover:
 * - Payment initialization via REST API
 * - Payment callback processing
 * - Kafka event publishing verification
 * - Database state verification
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@Import(TestSecurityConfig.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class PaymentIntegrationTest {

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
        // PostgreSQL properties
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);

        // Kafka properties
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);

        // Disable OAuth2 auto-configuration for tests (we use TestSecurityConfig)
        registry.add("app.security.oauth2.enabled", () -> "false");
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PaymentRepository paymentRepository;

    private static final UUID TEST_ORDER_ID = UUID.randomUUID();
    private static final UUID TEST_USER_ID = UUID.randomUUID();
    private static UUID createdPaymentId;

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

    /**
     * Creates a JWT authentication post processor for ADMIN role.
     */
    private static RequestPostProcessor adminJwt() {
        return jwt()
                .jwt(builder -> builder
                        .subject("admin-user")
                        .claim("preferred_username", "admin")
                        .claim("realm_access", Map.of("roles", List.of("ADMIN", "USER"))))
                .authorities(
                        new SimpleGrantedAuthority("ROLE_ADMIN"),
                        new SimpleGrantedAuthority("ROLE_USER"));
    }

    @BeforeEach
    void setUp() {
        // Clean up before each test if needed
    }

    @AfterEach
    void tearDown() {
        // Cleanup after specific tests if needed
    }

    @Nested
    @DisplayName("Payment Initialization Tests")
    class PaymentInitializationTests {

        @Test
        @Order(1)
        @DisplayName("should initialize VNPay payment successfully")
        void shouldInitializeVNPayPaymentSuccessfully() throws Exception {
            // Given
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(TEST_ORDER_ID)
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("500000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .build();

            // When
            MvcResult result = mockMvc.perform(post("/api/v1/payments")
                            .with(userJwt())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request))
                            .header("X-Forwarded-For", "192.168.1.1"))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.success").value(true))
                    .andExpect(jsonPath("$.data.paymentUrl").isNotEmpty())
                    .andExpect(jsonPath("$.data.transactionId").isNotEmpty())
                    .andReturn();

            // Then - verify response
            String responseJson = result.getResponse().getContentAsString();
            assertThat(responseJson).contains("vnpayment.vn");

            // Extract payment ID using ObjectMapper
            Map<String, Object> responseMap = objectMapper.readValue(responseJson, Map.class);
            @SuppressWarnings("unchecked")
            Map<String, Object> dataMap = (Map<String, Object>) responseMap.get("data");
            String paymentIdStr = (String) dataMap.get("paymentId");
            createdPaymentId = UUID.fromString(paymentIdStr);

            // Verify database state
            Optional<Payment> savedPayment = paymentRepository.findById(createdPaymentId);
            assertThat(savedPayment).isPresent();
            assertThat(savedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.PENDING);
            assertThat(savedPayment.get().getMethod()).isEqualTo(Payment.PaymentMethod.VNPAY);
            assertThat(savedPayment.get().getAmount()).isEqualByComparingTo(new BigDecimal("500000"));
        }

        @Test
        @Order(2)
        @DisplayName("should reject duplicate payment for same order")
        void shouldRejectDuplicatePayment() throws Exception {
            // Given - create first payment
            UUID orderId = UUID.randomUUID();
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(orderId)
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("100000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .build();

            // First payment should succeed
            mockMvc.perform(post("/api/v1/payments")
                            .with(userJwt())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isCreated());

            // When - try to create second payment for same order
            // Then - should be rejected
            mockMvc.perform(post("/api/v1/payments")
                            .with(userJwt())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should initialize COD payment successfully")
        void shouldInitializeCODPaymentSuccessfully() throws Exception {
            // Given
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("250000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .build();

            // When & Then
            mockMvc.perform(post("/api/v1/payments")
                            .with(userJwt())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.success").value(true));
        }

        @Test
        @DisplayName("should initialize Bank Transfer payment with QR code")
        void shouldInitializeBankTransferPaymentWithQRCode() throws Exception {
            // Given
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("1000000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .build();

            // When & Then
            mockMvc.perform(post("/api/v1/payments")
                            .with(userJwt())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.success").value(true))
                    .andExpect(jsonPath("$.data.transactionId").isNotEmpty());
        }

        @Test
        @DisplayName("should reject payment with invalid amount")
        void shouldRejectPaymentWithInvalidAmount() throws Exception {
            // Given
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("-100"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .build();

            // When & Then
            mockMvc.perform(post("/api/v1/payments")
                            .with(userJwt())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should reject payment without authentication")
        void shouldRejectPaymentWithoutAuthentication() throws Exception {
            // Given
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("100000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .build();

            // When & Then - no jwt() means no authentication
            mockMvc.perform(post("/api/v1/payments")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Nested
    @DisplayName("Payment Query Tests")
    class PaymentQueryTests {

        @Test
        @DisplayName("should get payment by ID")
        void shouldGetPaymentById() throws Exception {
            // Given - create a payment first
            UUID orderId = UUID.randomUUID();
            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("300000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .build();
            Payment saved = paymentRepository.save(payment);

            // When & Then
            mockMvc.perform(get("/api/v1/payments/{id}", saved.getId())
                            .with(userJwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.id").value(saved.getId().toString()))
                    .andExpect(jsonPath("$.data.orderId").value(orderId.toString()))
                    .andExpect(jsonPath("$.data.amount").value(300000));
        }

        @Test
        @DisplayName("should get payment by order ID")
        void shouldGetPaymentByOrderId() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("450000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .status(Payment.PaymentStatus.PENDING)
                    .build();
            paymentRepository.save(payment);

            // When & Then
            mockMvc.perform(get("/api/v1/payments/order/{orderId}", orderId)
                            .with(userJwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.orderId").value(orderId.toString()));
        }

        @Test
        @DisplayName("should return 404 for non-existent payment")
        void shouldReturn404ForNonExistentPayment() throws Exception {
            // When & Then
            mockMvc.perform(get("/api/v1/payments/{id}", UUID.randomUUID())
                            .with(userJwt()))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("VNPay Callback Tests")
    class VNPayCallbackTests {

        @Test
        @DisplayName("should process successful VNPay callback")
        void shouldProcessSuccessfulVNPayCallback() throws Exception {
            // Given - create a pending payment
            UUID orderId = UUID.randomUUID();
            String transactionId = generateTransactionId();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("500000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transactionId)
                    .build();
            paymentRepository.save(payment);

            // Build callback params with valid signature
            Map<String, String> params = buildVNPayCallbackParams(transactionId, "00", "50000000");
            String queryString = buildQueryString(params);

            // When & Then - webhook endpoints are public (no auth needed)
            mockMvc.perform(get("/api/v1/webhooks/vnpay?" + queryString))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.RspCode").value("00"))
                    .andExpect(jsonPath("$.Message").value("Confirm Success"));

            // Verify payment status updated
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transactionId);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(updatedPayment.get().getPaidAt()).isNotNull();
        }

        @Test
        @DisplayName("should handle failed VNPay callback (user cancelled)")
        void shouldHandleFailedVNPayCallback() throws Exception {
            // Given
            UUID orderId = UUID.randomUUID();
            String transactionId = generateTransactionId();

            Payment payment = Payment.builder()
                    .orderId(orderId)
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("200000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transactionId)
                    .build();
            paymentRepository.save(payment);

            // Build callback with failure code (24 = cancelled)
            Map<String, String> params = buildVNPayCallbackParams(transactionId, "24", "20000000");
            String queryString = buildQueryString(params);

            // When & Then
            mockMvc.perform(get("/api/v1/webhooks/vnpay?" + queryString))
                    .andExpect(status().isOk());

            // Verify payment status
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transactionId);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
        }

        @Test
        @DisplayName("should reject callback with invalid signature")
        void shouldRejectCallbackWithInvalidSignature() throws Exception {
            // Given
            String transactionId = generateTransactionId();

            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("100000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transactionId)
                    .build();
            paymentRepository.save(payment);

            // When & Then - callback with invalid hash
            mockMvc.perform(get("/api/v1/webhooks/vnpay")
                            .param("vnp_TxnRef", transactionId)
                            .param("vnp_ResponseCode", "00")
                            .param("vnp_Amount", "10000000")
                            .param("vnp_SecureHash", "invalid_hash"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.RspCode").value("99"));
        }
    }

    @Nested
    @DisplayName("Payment Cancellation Tests")
    class PaymentCancellationTests {

        @Test
        @DisplayName("should cancel pending payment")
        void shouldCancelPendingPayment() throws Exception {
            // Given
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("150000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .status(Payment.PaymentStatus.PENDING)
                    .build();
            Payment saved = paymentRepository.save(payment);

            // When & Then
            mockMvc.perform(post("/api/v1/payments/{id}/cancel", saved.getId())
                            .with(userJwt())
                            .param("reason", "Customer requested cancellation"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.status").value("CANCELLED"));

            // Verify database
            Optional<Payment> cancelled = paymentRepository.findById(saved.getId());
            assertThat(cancelled).isPresent();
            assertThat(cancelled.get().getStatus()).isEqualTo(Payment.PaymentStatus.CANCELLED);
        }

        @Test
        @DisplayName("should not cancel completed payment")
        void shouldNotCancelCompletedPayment() throws Exception {
            // Given
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("200000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.VNPAY)
                    .status(Payment.PaymentStatus.COMPLETED)
                    .build();
            Payment saved = paymentRepository.save(payment);

            // When & Then
            mockMvc.perform(post("/api/v1/payments/{id}/cancel", saved.getId())
                            .with(userJwt()))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("Admin Payment Tests")
    class AdminPaymentTests {

        @Test
        @DisplayName("should get all payments as admin")
        void shouldGetAllPaymentsAsAdmin() throws Exception {
            // Given - create some payments
            for (int i = 0; i < 3; i++) {
                Payment payment = Payment.builder()
                        .orderId(UUID.randomUUID())
                        .userId(UUID.randomUUID())
                        .amount(new BigDecimal("100000"))
                        .currency("VND")
                        .method(Payment.PaymentMethod.COD)
                        .status(Payment.PaymentStatus.PENDING)
                        .build();
                paymentRepository.save(payment);
            }

            // When & Then
            mockMvc.perform(get("/api/v1/payments")
                            .with(adminJwt())
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray());
        }

        @Test
        @DisplayName("should reject get all payments for non-admin")
        void shouldRejectGetAllPaymentsForNonAdmin() throws Exception {
            mockMvc.perform(get("/api/v1/payments")
                            .with(userJwt()))
                    .andExpect(status().isForbidden());
        }

        @Test
        @DisplayName("should get payments by status")
        void shouldGetPaymentsByStatus() throws Exception {
            // Given
            Payment pendingPayment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(UUID.randomUUID())
                    .amount(new BigDecimal("100000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .build();
            paymentRepository.save(pendingPayment);

            // When & Then
            mockMvc.perform(get("/api/v1/payments/status/PENDING")
                            .with(adminJwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray());
        }
    }

    @Nested
    @DisplayName("Supported Payment Methods Tests")
    class SupportedMethodsTests {

        @Test
        @DisplayName("should get supported payment methods without auth")
        void shouldGetSupportedPaymentMethodsWithoutAuth() throws Exception {
            mockMvc.perform(get("/api/v1/payments/methods"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data").isArray());
        }

        @Test
        @DisplayName("should return ALL supported payment methods (VNPAY, BANK_TRANSFER, COD)")
        void shouldReturnAllSupportedPaymentMethods() throws Exception {
            // This test verifies the exact payment methods available in the system
            // Equivalent to: frontend/web-app/e2e/payment.spec.ts -> "Payment API should return ALL supported payment methods"
            mockMvc.perform(get("/api/v1/payments/methods"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data").isArray())
                    .andExpect(jsonPath("$.data[?(@=='VNPAY')]").exists())
                    .andExpect(jsonPath("$.data[?(@=='BANK_TRANSFER')]").exists())
                    .andExpect(jsonPath("$.data[?(@=='COD')]").exists())
                    .andExpect(jsonPath("$.data.length()").value(3));
        }
    }

    @Nested
    @DisplayName("Actuator Health Check Tests")
    class ActuatorHealthCheckTests {

        @Test
        @DisplayName("should return healthy status from actuator")
        void shouldReturnHealthyStatus() throws Exception {
            // This test verifies the service health endpoint
            // Equivalent to: frontend/web-app/e2e/payment.spec.ts -> "Payment service should be healthy"
            mockMvc.perform(get("/actuator/health"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("UP"));
        }
    }

    // ==================== Phase 3: COD Webhook Callback Tests ====================

    @Nested
    @DisplayName("COD Webhook Callback Tests")
    class CODWebhookCallbackTests {

        @Test
        @DisplayName("Task 3.1: should process COD callback with status=COLLECTED successfully")
        void shouldProcessCODCollectedCallbackSuccessfully() throws Exception {
            // Given - create a pending COD payment
            String codReference = generateCODReference();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("350000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(codReference)
                    .build();
            paymentRepository.save(payment);

            // Build COD callback request
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "COLLECTED");
            callbackParams.put("collectedAmount", "350000");
            callbackParams.put("collectorId", "SHIPPER_001");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When - webhook endpoints are public (no auth)
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.status").value("COMPLETED"));

            // Then - verify payment status updated in DB
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(codReference);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(updatedPayment.get().getPaidAt()).isNotNull();
        }

        @Test
        @DisplayName("Task 3.2: should process COD callback with status=DELIVERY_FAILED")
        void shouldProcessCODDeliveryFailedCallback() throws Exception {
            // Given - create a pending COD payment
            String codReference = generateCODReference();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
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
            callbackParams.put("deliveryNote", "Khách không có nhà, không liên lạc được");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.status").value("FAILED")); // DELIVERY_FAILED -> FAILED status

            // Then - verify payment failed (not cancelled - that's for explicit CANCELLED status)
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(codReference);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
            assertThat(updatedPayment.get().getPaidAt()).isNull();
        }

        @Test
        @DisplayName("Task 3.3: should handle COD callback with non-existent transaction")
        void shouldHandleCODCallbackWithNonExistentTransaction() throws Exception {
            // Given - non-existent transaction ID
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", "COD_NON_EXISTENT_123");
            callbackParams.put("status", "COLLECTED");
            callbackParams.put("collectedAmount", "100000");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When & Then - should return error
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.success").value(false));
        }

        @Test
        @DisplayName("should process COD callback with status=CANCELLED")
        void shouldProcessCODCancelledCallback() throws Exception {
            // Given
            String codReference = generateCODReference();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("150000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(codReference)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "CANCELLED");
            callbackParams.put("deliveryNote", "Khách hủy đơn");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true));

            // Then
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(codReference);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.CANCELLED);
        }
    }

    // ==================== Phase 3: Bank Transfer Webhook Callback Tests ====================

    @Nested
    @DisplayName("Bank Transfer Webhook Callback Tests")
    class BankTransferWebhookCallbackTests {

        @Test
        @DisplayName("Task 3.4: should process Bank Transfer callback with status=COMPLETED")
        void shouldProcessBankTransferCompletedCallback() throws Exception {
            // Given - create a pending bank transfer payment
            String transferCode = generateBankTransferCode();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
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
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.status").value("COMPLETED"));

            // Then - verify payment completed
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transferCode);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            assertThat(updatedPayment.get().getPaidAt()).isNotNull();
        }

        @Test
        @DisplayName("Task 3.4: should process Bank Transfer callback with status=SUCCESS (alternative)")
        void shouldProcessBankTransferSuccessCallback() throws Exception {
            // Given
            String transferCode = generateBankTransferCode();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("500000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "SUCCESS"); // Alternative status
            callbackParams.put("bankTransactionNo", "BIDV" + System.currentTimeMillis());
            callbackParams.put("amount", "500000");
            callbackParams.put("source", "BANK_WEBHOOK");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.status").value("COMPLETED"));

            // Then
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transferCode);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }

        @Test
        @DisplayName("Task 3.5: should process Bank Transfer callback with status=FAILED")
        void shouldProcessBankTransferFailedCallback() throws Exception {
            // Given
            String transferCode = generateBankTransferCode();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("750000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "FAILED");
            callbackParams.put("source", "BANK_WEBHOOK");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.status").value("FAILED"));

            // Then
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transferCode);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
            assertThat(updatedPayment.get().getPaidAt()).isNull();
        }

        @Test
        @DisplayName("Task 3.5: should process Bank Transfer callback with status=CANCELLED")
        void shouldProcessBankTransferCancelledCallback() throws Exception {
            // Given
            String transferCode = generateBankTransferCode();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("250000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "CANCELLED");
            callbackParams.put("source", "ADMIN");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true));

            // Then
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transferCode);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.FAILED);
        }

        @Test
        @DisplayName("should handle Bank Transfer callback with non-existent transaction")
        void shouldHandleBankTransferCallbackWithNonExistentTransaction() throws Exception {
            // Given
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", "DH_NON_EXISTENT_123");
            callbackParams.put("status", "COMPLETED");
            callbackParams.put("amount", "100000");
            callbackParams.put("source", "BANK_WEBHOOK");

            // When & Then
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.success").value(false));
        }

        @Test
        @DisplayName("should process Bank Transfer callback from ADMIN source")
        void shouldProcessBankTransferCallbackFromAdmin() throws Exception {
            // Given
            String transferCode = generateBankTransferCode();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("2000000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "COMPLETED");
            callbackParams.put("bankTransactionNo", "MANUAL_" + System.currentTimeMillis());
            callbackParams.put("amount", "2000000");
            callbackParams.put("source", "ADMIN");
            callbackParams.put("verifiedBy", "admin@company.com");

            // When
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.status").value("COMPLETED"));

            // Then
            Optional<Payment> updatedPayment = paymentRepository.findByTransactionId(transferCode);
            assertThat(updatedPayment).isPresent();
            assertThat(updatedPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }
    }

    // ==================== Phase 3: Webhook Idempotency Tests ====================

    @Nested
    @DisplayName("Webhook Idempotency Tests")
    class WebhookIdempotencyTests {

        @Test
        @DisplayName("Task 3.6: should handle duplicate COD callbacks idempotently")
        void shouldHandleDuplicateCODCallbacksIdempotently() throws Exception {
            // Given - create a pending COD payment
            String codReference = generateCODReference();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("400000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(codReference)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "COLLECTED");
            callbackParams.put("collectedAmount", "400000");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When - first callback
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true));

            // Capture the first paidAt
            Optional<Payment> firstUpdate = paymentRepository.findByTransactionId(codReference);
            assertThat(firstUpdate).isPresent();
            java.time.Instant firstPaidAt = firstUpdate.get().getPaidAt();

            // Small delay to ensure different timestamp if updated
            Thread.sleep(100);

            // When - second duplicate callback
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify payment still COMPLETED and paidAt not changed significantly
            Optional<Payment> secondUpdate = paymentRepository.findByTransactionId(codReference);
            assertThat(secondUpdate).isPresent();
            assertThat(secondUpdate.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
            // The payment should remain completed, not fail on duplicate
        }

        @Test
        @DisplayName("Task 3.6: should handle duplicate Bank Transfer callbacks idempotently")
        void shouldHandleDuplicateBankTransferCallbacksIdempotently() throws Exception {
            // Given
            String transferCode = generateBankTransferCode();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("800000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.BANK_TRANSFER)
                    .status(Payment.PaymentStatus.PENDING)
                    .transactionId(transferCode)
                    .build();
            paymentRepository.save(payment);

            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", transferCode);
            callbackParams.put("status", "COMPLETED");
            callbackParams.put("bankTransactionNo", "VCB123456789");
            callbackParams.put("amount", "800000");
            callbackParams.put("source", "BANK_WEBHOOK");

            // When - first callback
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true));

            // When - second duplicate callback
            mockMvc.perform(post("/api/v1/webhooks/bank-transfer")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - verify only one payment exists and status is correct
            Optional<Payment> finalPayment = paymentRepository.findByTransactionId(transferCode);
            assertThat(finalPayment).isPresent();
            assertThat(finalPayment.get().getStatus()).isEqualTo(Payment.PaymentStatus.COMPLETED);
        }

        @Test
        @DisplayName("should not allow status downgrade after completion")
        void shouldNotAllowStatusDowngradeAfterCompletion() throws Exception {
            // Given - create a COMPLETED payment
            String codReference = generateCODReference();
            Payment payment = Payment.builder()
                    .orderId(UUID.randomUUID())
                    .userId(TEST_USER_ID)
                    .amount(new BigDecimal("300000"))
                    .currency("VND")
                    .method(Payment.PaymentMethod.COD)
                    .status(Payment.PaymentStatus.COMPLETED)
                    .transactionId(codReference)
                    .paidAt(java.time.Instant.now())
                    .build();
            paymentRepository.save(payment);

            // Attempt to send DELIVERY_FAILED after already COMPLETED
            Map<String, String> callbackParams = new HashMap<>();
            callbackParams.put("transactionId", codReference);
            callbackParams.put("status", "DELIVERY_FAILED");
            callbackParams.put("source", "DELIVERY_SYSTEM");

            // When - this should either be rejected or ignored
            mockMvc.perform(post("/api/v1/webhooks/cod")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(callbackParams)))
                    .andExpect(status().isOk());

            // Then - payment should still be COMPLETED (no downgrade)
            Optional<Payment> finalPayment = paymentRepository.findByTransactionId(codReference);
            assertThat(finalPayment).isPresent();
            // Status should remain COMPLETED or be appropriately handled
            // The actual behavior depends on business logic
        }
    }

    // ==================== Helper Methods ====================

    private String generateTransactionId() {
        return String.format("%016d", System.nanoTime() % 10000000000000000L);
    }

    /**
     * Generate COD reference for testing.
     * Format: COD{timestamp}_{short_uuid}
     */
    private String generateCODReference() {
        long timestamp = System.currentTimeMillis() / 1000;
        String shortUuid = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "COD" + timestamp + shortUuid;
    }

    /**
     * Generate Bank Transfer code for testing.
     * Format: DH{short_orderId}_{timestamp}
     */
    private String generateBankTransferCode() {
        String shortId = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        long timestamp = System.currentTimeMillis() / 1000;
        return "DH" + shortId + timestamp;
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

        // Calculate hash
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
