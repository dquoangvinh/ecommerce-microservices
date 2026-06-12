package com.ecommerce.payment.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.payment.config.BankTransferConfig;
import com.ecommerce.payment.mapper.PaymentMapper;
import com.ecommerce.payment.mapper.RefundMapper;
import com.ecommerce.payment.model.dto.CreatePaymentRequest;
import com.ecommerce.payment.model.dto.PaymentDto;
import com.ecommerce.payment.model.dto.PaymentInitResponseDto;
import com.ecommerce.payment.model.dto.RefundDto;
import com.ecommerce.payment.model.dto.RefundRequest;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.model.entity.Refund;
import com.ecommerce.payment.provider.PaymentProvider;
import com.ecommerce.payment.provider.PaymentProviderFactory;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.dto.saga.PaymentProcessResponse;
import com.ecommerce.event.dto.saga.PaymentRefundResponse;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.payment.repository.PaymentRepository;
import com.ecommerce.payment.repository.RefundRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;
    private final PaymentMapper paymentMapper;
    private final RefundMapper refundMapper;
    private final PaymentProviderFactory providerFactory;
    private final OutboxEventPublisher outboxEventPublisher;
    private final BankTransferConfig bankTransferConfig;

    /**
     * Initialize a payment - creates payment record and initiates with provider
     */
    @Transactional
    public PaymentInitResponseDto initializePayment(CreatePaymentRequest request, String clientIp) {
        log.info("Initializing payment for order: {}, method: {}", request.getOrderId(), request.getMethod());

        // Check if payment already exists for this order — allow idempotent retry
        paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(request.getOrderId())
                .ifPresent(existing -> {
                    if (existing.getStatus() == Payment.PaymentStatus.COMPLETED) {
                        throw new BusinessException("Order already paid");
                    }
                    // Cancel stale PENDING/PROCESSING payment to allow retry
                    // This handles the case where previous attempt timed out or failed mid-flight
                    if (existing.getStatus() == Payment.PaymentStatus.PENDING ||
                        existing.getStatus() == Payment.PaymentStatus.PROCESSING) {
                        existing.setStatus(Payment.PaymentStatus.CANCELLED);
                        existing.setGatewayResponse("Cancelled: New payment attempt initiated");
                        paymentRepository.save(existing);
                        log.info("Cancelled stale payment {} for retry, order: {}", existing.getId(), request.getOrderId());
                    }
                });

        // Get provider for the payment method
        PaymentProvider provider = providerFactory.getProvider(request.getMethod());

        // Create payment record
        UUID userId = request.getUserId();
        Payment payment = Payment.builder()
                .orderId(request.getOrderId())
                .userId(userId)
                .amount(request.getAmount())
                .currency(request.getCurrency() != null ? request.getCurrency() : "VND")
                .method(request.getMethod())
                .status(Payment.PaymentStatus.PENDING)
                .clientIp(clientIp)
                .build();

        payment = paymentRepository.save(payment);

        // Initialize with provider
        PaymentInitResponse initResponse = provider.initPayment(payment, clientIp, request.getReturnUrl());

        if (initResponse.isSuccess()) {
            payment.setTransactionId(initResponse.getTransactionId());
            payment.setPaymentUrl(initResponse.getPaymentUrl());
            payment.setQrCodeUrl(initResponse.getQrCodeUrl());
            payment.setExpiredAt(initResponse.getExpiredAt());
            if (initResponse.getAdditionalData() != null) {
                payment.setBankCode(initResponse.getAdditionalData().get("bankCode"));
            }
            payment.setStatus(Payment.PaymentStatus.PENDING);
            payment = paymentRepository.save(payment);

            log.info("Payment initialized successfully for order: {}, transactionId: {}",
                    request.getOrderId(), initResponse.getTransactionId());
        } else {
            payment.setStatus(Payment.PaymentStatus.FAILED);
            payment.setGatewayResponse(initResponse.getErrorMessage());
            paymentRepository.save(payment);

            log.error("Payment initialization failed for order: {}, error: {}",
                    request.getOrderId(), initResponse.getErrorMessage());
        }

        return PaymentInitResponseDto.builder()
                .paymentId(payment.getId())
                .orderId(payment.getOrderId())
                .transactionId(initResponse.getTransactionId())
                .paymentUrl(initResponse.getPaymentUrl())
                .qrCodeUrl(initResponse.getQrCodeUrl())
                .expiredAt(initResponse.getExpiredAt())
                .success(initResponse.isSuccess())
                .errorCode(initResponse.getErrorCode())
                .errorMessage(initResponse.getErrorMessage())
                .additionalData(initResponse.getAdditionalData())
                .build();
    }

    /**
     * Process callback from payment provider
     */
    @Transactional
    public PaymentDto processCallback(Payment.PaymentMethod method, Map<String, String> params) {
        PaymentProvider provider = providerFactory.getProvider(method);

        // Verify callback signature
        if (!provider.verifyCallback(params)) {
            log.error("Invalid callback signature for method: {}", method);
            throw new BusinessException("Invalid callback signature");
        }

        // Process callback
        PaymentQueryResponse response = provider.processCallback(params);

        // Find payment by transaction ID
        Payment payment = paymentRepository.findByTransactionId(response.getTransactionId())
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "transactionId", response.getTransactionId()));

        // Update payment status
        Payment.PaymentStatus previousStatus = payment.getStatus();
        payment.setStatus(response.getStatus());
        payment.setProviderTransactionId(response.getProviderTransactionId());
        payment.setBankCode(response.getBankCode());
        payment.setCallbackData(response.getRawResponse());

        if (response.getPaidAt() != null) {
            payment.setPaidAt(response.getPaidAt());
        }

        if (response.getPaidAmount() != null) {
            // Verify amount matches
            if (payment.getAmount().compareTo(response.getPaidAmount()) != 0) {
                log.warn("Payment amount mismatch for transactionId: {}. Expected: {}, Received: {}",
                        response.getTransactionId(), payment.getAmount(), response.getPaidAmount());
            }
        }

        if (!response.isSuccess() && response.getErrorMessage() != null) {
            payment.setGatewayResponse(response.getErrorCode() + ": " + response.getErrorMessage());
        }

        payment = paymentRepository.save(payment);

        // Send Kafka event if status changed to terminal state
        if (previousStatus != payment.getStatus()) {
            sendPaymentStatusEvent(payment, response.isSuccess());
        }

        log.info("Payment callback processed: transactionId={}, status={}->{}",
                response.getTransactionId(), previousStatus, payment.getStatus());

        return paymentMapper.toDto(payment);
    }

    /**
     * Cancel a pending payment
     */
    @Transactional
    public PaymentDto cancelPayment(UUID paymentId, String reason) {
        Payment payment = getPaymentById(paymentId);

        if (payment.getStatus() != Payment.PaymentStatus.PENDING &&
            payment.getStatus() != Payment.PaymentStatus.PROCESSING) {
            throw new BusinessException("Cannot cancel payment with status: " + payment.getStatus());
        }

        payment.setStatus(Payment.PaymentStatus.CANCELLED);
        payment.setGatewayResponse("Cancelled: " + (reason != null ? reason : "User requested"));
        payment = paymentRepository.save(payment);

        sendPaymentStatusEvent(payment, false);

        log.info("Payment cancelled: paymentId={}, reason={}", paymentId, reason);

        return paymentMapper.toDto(payment);
    }

    // ── Saga response methods (atomic business logic + outbox publish) ──

    /**
     * Initialize payment for saga and publish response atomically via outbox.
     *
     * <p><b>Async payment semantics:</b>
     * <ul>
     *   <li><b>COD</b> — "init success" == "payment committed" (customer pays on
     *       delivery, no gateway callback). Emit {@code success=true} now so the
     *       saga can advance to order completion.</li>
     *   <li><b>Online gateways (VNPAY / MOMO / BANK_TRANSFER)</b> — "init success"
     *       only means a payment intent / URL was created. Actual money hasn't
     *       moved. Emitting {@code success=true} here would prematurely mark the
     *       order PAID before the customer actually pays on the gateway page,
     *       which causes lost revenue in production (inventory confirmed, money
     *       never received). Instead, stay silent and let the saga wait for the
     *       gateway's async callback — {@code processCallback} publishes the
     *       real {@code payment.processed.response} via {@code sendPaymentStatusEvent}.
     *       {@code SagaTimeoutChecker} releases the reservation if the callback
     *       never arrives.</li>
     *   <li><b>Init failure</b> (any method) — emit {@code success=false} so the
     *       saga can compensate immediately without waiting for a timeout.</li>
     * </ul>
     *
     * <p>Self-invocation of {@link #initializePayment} bypasses its
     * {@code @Transactional} proxy, so both business logic and saga response run
     * in THIS transaction.
     */
    @Transactional
    public PaymentInitResponseDto initializePaymentForSaga(CreatePaymentRequest request, String clientIp) {
        PaymentInitResponseDto result = initializePayment(request, clientIp);

        boolean isCOD = request.getMethod() == Payment.PaymentMethod.COD;
        boolean shouldEmit = !result.isSuccess() || isCOD;

        if (shouldEmit) {
            PaymentProcessResponse response = PaymentProcessResponse.builder()
                    .orderId(request.getOrderId().toString())
                    .paymentId(result.getPaymentId() != null ? result.getPaymentId().toString() : null)
                    .success(result.isSuccess())
                    .reason(result.isSuccess()
                            ? "COD payment accepted — awaiting delivery"
                            : result.getErrorMessage())
                    .build();
            outboxEventPublisher.publish("payment.processed.response", request.getOrderId().toString(), response);
        } else {
            log.info("Payment initialized for async gateway method={}, orderId={} — waiting for callback, not emitting saga response yet",
                    request.getMethod(), request.getOrderId());
        }

        return result;
    }

    /**
     * Publish saga payment failure response via outbox (separate transaction).
     */
    @Transactional
    public void publishSagaPaymentFailure(String orderId, String reason) {
        PaymentProcessResponse response = PaymentProcessResponse.builder()
                .orderId(orderId)
                .paymentId(null)
                .success(false)
                .reason(reason)
                .build();
        outboxEventPublisher.publish("payment.processed.response", orderId, response);
    }

    /**
     * Publish payment status event to saga orchestrator.
     * Always uses "payment.processed.response" topic — the saga distinguishes
     * success/failure via the response's success boolean, not the topic name.
     */
    private void sendPaymentStatusEvent(Payment payment, boolean success) {
        PaymentProcessResponse response = PaymentProcessResponse.builder()
                .orderId(payment.getOrderId().toString())
                .paymentId(payment.getId().toString())
                .success(success)
                .reason(payment.getGatewayResponse())
                .build();
        outboxEventPublisher.publish("payment.processed.response", payment.getOrderId().toString(), response);
    }

    // ── Refund methods ──

    /**
     * Refund a completed payment. Creates a Refund record, updates Payment status,
     * and publishes a payment.refund.response event via outbox.
     *
     * In production, this would also call the provider's refund API
     * (e.g. VNPay vnp_Command=refund, MoMo /api/refund/do-refund).
     * For thesis scope, the refund is recorded internally.
     */
    @Transactional
    public RefundDto refundPayment(UUID paymentId, RefundRequest request, String initiatedBy) {
        Payment payment = getPaymentById(paymentId);

        if (payment.getStatus() != Payment.PaymentStatus.COMPLETED) {
            throw new BusinessException("Cannot refund payment with status: " + payment.getStatus());
        }

        BigDecimal refundAmount = request.getAmount() != null ? request.getAmount() : payment.getAmount();
        Refund.RefundType refundType = refundAmount.compareTo(payment.getAmount()) < 0
                ? Refund.RefundType.PARTIAL
                : Refund.RefundType.FULL;

        if (refundAmount.compareTo(payment.getAmount()) > 0) {
            throw new BusinessException("Refund amount exceeds payment amount");
        }

        // Create refund record
        Refund refund = Refund.builder()
                .paymentId(payment.getId())
                .orderId(payment.getOrderId())
                .amount(refundAmount)
                .reason(request.getReason())
                .status(Refund.RefundStatus.COMPLETED)
                .refundType(refundType)
                .initiatedBy(initiatedBy)
                .processedAt(Instant.now())
                .build();

        // In production: call provider refund API here and set providerRefundId
        // VNPay: GET /merchant_webapi/merchant.html?vnp_Command=refund&...
        // MoMo: POST /api/refund/do-refund { requestId, amount, transId, description }
        log.info("Refund processed internally (provider API call skipped in thesis scope): " +
                "paymentId={}, amount={}, method={}", paymentId, refundAmount, payment.getMethod());

        refund = refundRepository.save(refund);

        // Update payment status
        payment.setStatus(Payment.PaymentStatus.REFUNDED);
        payment.setGatewayResponse("Refunded: " + request.getReason());
        paymentRepository.save(payment);

        // Publish refund response event (consumed by saga orchestrator)
        PaymentRefundResponse response = PaymentRefundResponse.builder()
                .orderId(payment.getOrderId().toString())
                .success(true)
                .reason("Refund completed: " + refundAmount + " " + payment.getCurrency())
                .build();
        outboxEventPublisher.publish(EventTopics.PAYMENT_REFUND_RESPONSE,
                payment.getOrderId().toString(), response);

        log.info("Payment refunded: paymentId={}, refundId={}, amount={}, type={}",
                paymentId, refund.getId(), refundAmount, refundType);

        return refundMapper.toDto(refund);
    }

    /**
     * Handle saga refund request — refund payment for a given order.
     * Publishes refund response via outbox atomically.
     */
    @Transactional
    public void refundPaymentForSaga(String orderId, String reason) {
        try {
            Payment payment = getPaymentByOrderId(UUID.fromString(orderId));

            if (payment.getStatus() != Payment.PaymentStatus.COMPLETED) {
                log.warn("Saga refund skipped — payment not COMPLETED for order: {}, status: {}",
                        orderId, payment.getStatus());
                publishSagaRefundResponse(orderId, true, "Payment not in COMPLETED state, no refund needed");
                return;
            }

            RefundRequest request = RefundRequest.builder()
                    .reason(reason)
                    .build();
            refundPayment(payment.getId(), request, "SAGA");

        } catch (ResourceNotFoundException e) {
            log.warn("Saga refund skipped — no payment found for order: {}", orderId);
            publishSagaRefundResponse(orderId, true, "No payment found for order");
        } catch (Exception e) {
            log.error("Saga refund failed for order: {}", orderId, e);
            publishSagaRefundResponse(orderId, false, e.getMessage());
        }
    }

    private void publishSagaRefundResponse(String orderId, boolean success, String reason) {
        PaymentRefundResponse response = PaymentRefundResponse.builder()
                .orderId(orderId)
                .success(success)
                .reason(reason)
                .build();
        outboxEventPublisher.publish(EventTopics.PAYMENT_REFUND_RESPONSE, orderId, response);
    }

    /**
     * Get refund history for a payment.
     */
    @Transactional(readOnly = true)
    public List<RefundDto> getRefundsByPaymentId(UUID paymentId) {
        return refundMapper.toDtoList(refundRepository.findByPaymentId(paymentId));
    }

    // Query methods

    public Payment getPaymentById(UUID id) {
        return paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "id", id));
    }

    public Payment getPaymentByOrderId(UUID orderId) {
        return paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "orderId", orderId));
    }

    public PaymentDto getPaymentDtoById(UUID id) {
        return enrichBankTransferInfo(paymentMapper.toDto(getPaymentById(id)));
    }

    public PaymentDto getPaymentDtoById(UUID userId, UUID id) {
        Payment payment = getPaymentById(id);
        verifyOwnership(payment, userId);
        return enrichBankTransferInfo(paymentMapper.toDto(payment));
    }

    public PaymentDto getPaymentDtoByOrderId(UUID orderId) {
        return enrichBankTransferInfo(paymentMapper.toDto(getPaymentByOrderId(orderId)));
    }

    public PaymentDto getPaymentDtoByOrderId(UUID userId, UUID orderId) {
        Payment payment = getPaymentByOrderId(orderId);
        verifyOwnership(payment, userId);
        return enrichBankTransferInfo(paymentMapper.toDto(payment));
    }

    /**
     * Enrich PaymentDto with merchant bank account info for bank transfer payments.
     * Account number and name are merchant-level config, not stored per payment.
     */
    private PaymentDto enrichBankTransferInfo(PaymentDto dto) {
        if (dto.getMethod() == Payment.PaymentMethod.BANK_TRANSFER) {
            dto.setAccountNumber(bankTransferConfig.getAccountNumber());
            dto.setAccountName(bankTransferConfig.getAccountName());
        }
        return dto;
    }

    private void verifyOwnership(Payment payment, UUID userId) {
        if (!payment.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You do not have permission to access this payment");
        }
    }

    public Page<PaymentDto> getAllPayments(String status, Pageable pageable) {
        if (status != null && !status.isBlank()) {
            Payment.PaymentStatus paymentStatus = Payment.PaymentStatus.valueOf(status);
            return paymentRepository.findByStatus(paymentStatus, pageable)
                    .map(paymentMapper::toDto);
        }
        return paymentRepository.findAll(pageable)
                .map(paymentMapper::toDto);
    }

    public Page<PaymentDto> getPaymentsByUserId(UUID userId, Pageable pageable) {
        return paymentRepository.findByUserId(userId, pageable)
                .map(paymentMapper::toDto);
    }

    public Page<PaymentDto> getPaymentsByStatus(Payment.PaymentStatus status, Pageable pageable) {
        return paymentRepository.findByStatus(status, pageable)
                .map(paymentMapper::toDto);
    }

    /**
     * Get supported payment methods
     */
    public List<Payment.PaymentMethod> getSupportedPaymentMethods() {
        return providerFactory.getSupportedMethods();
    }

    /**
     * Get payment method breakdown stats.
     */
    public List<Map<String, Object>> getPaymentMethodStats() {
        return paymentRepository.getPaymentMethodStats().stream()
                .map(row -> Map.<String, Object>of(
                        "method", row[0].toString(),
                        "count", ((Number) row[1]).longValue(),
                        "totalAmount", row[2]
                ))
                .toList();
    }
}
