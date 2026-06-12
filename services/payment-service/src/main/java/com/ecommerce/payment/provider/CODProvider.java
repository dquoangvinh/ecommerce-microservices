package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.CODConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;

/**
 * Cash on Delivery (COD) payment provider.
 * Payment is collected upon order delivery.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class CODProvider implements PaymentProvider {

    private final CODConfig codConfig;

    @Override
    public Payment.PaymentMethod getPaymentMethod() {
        return Payment.PaymentMethod.COD;
    }

    @Override
    public PaymentInitResponse initPayment(Payment payment, String clientIp, String returnUrl) {
        try {
            // Validate COD constraints
            if (!codConfig.isEnabled()) {
                return PaymentInitResponse.failure("COD_DISABLED", "Thanh toán khi nhận hàng (COD) hiện không khả dụng");
            }

            BigDecimal amount = payment.getAmount();

            // Check max amount
            if (codConfig.getMaxAmount() != null && amount.compareTo(codConfig.getMaxAmount()) > 0) {
                return PaymentInitResponse.failure(
                        "COD_MAX_EXCEEDED",
                        String.format("Đơn hàng vượt quá hạn mức COD (%s VND)", codConfig.getMaxAmount())
                );
            }

            // Check min amount
            if (codConfig.getMinAmount() != null && amount.compareTo(codConfig.getMinAmount()) < 0) {
                return PaymentInitResponse.failure(
                        "COD_MIN_NOT_MET",
                        String.format("Đơn hàng chưa đạt giá trị tối thiểu cho COD (%s VND)", codConfig.getMinAmount())
                );
            }

            // Calculate COD fee if any
            BigDecimal codFee = calculateCODFee(amount);
            BigDecimal totalAmount = amount.add(codFee);

            // Generate COD reference number
            String codReference = generateCODReference(payment);

            // Set expiration (auto-cancel if not delivered within X days)
            Instant expireTime = Instant.now().plus(codConfig.getAutoCancelDays(), ChronoUnit.DAYS);

            // Update payment amount to include COD fee so callback verification matches
            if (codFee.compareTo(BigDecimal.ZERO) > 0) {
                payment.setAmount(totalAmount);
            }

            log.info("COD payment initiated for order: {}, reference: {}, amount: {}, fee: {}",
                    payment.getOrderId(), codReference, amount, codFee);

            return PaymentInitResponse.builder()
                    .success(true)
                    .transactionId(codReference)
                    .expiredAt(expireTime)
                    .additionalData(Map.of(
                            "paymentMethod", "COD",
                            "originalAmount", amount.toString(),
                            "codFee", codFee.toString(),
                            "totalAmount", totalAmount.toString(),
                            "instruction", "Thanh toán bằng tiền mặt khi nhận hàng",
                            "note", "Vui lòng chuẩn bị đúng số tiền: " + totalAmount + " VND"
                    ))
                    .build();

        } catch (Exception e) {
            log.error("Failed to initiate COD payment for order: {}", payment.getOrderId(), e);
            return PaymentInitResponse.failure("COD_ERROR", e.getMessage());
        }
    }

    @Override
    public PaymentQueryResponse processCallback(Map<String, String> params) {
        // COD callbacks come from delivery system or admin confirmation
        String transactionId = params.get("transactionId");
        String status = params.get("status");
        String collectedAmountStr = params.get("collectedAmount");
        String collectorId = params.getOrDefault("collectorId", "UNKNOWN");
        String deliveryNote = params.get("deliveryNote");

        PaymentQueryResponse.PaymentQueryResponseBuilder builder = PaymentQueryResponse.builder()
                .transactionId(transactionId)
                .rawResponse(params.toString());

        if (collectedAmountStr != null) {
            builder.paidAmount(new BigDecimal(collectedAmountStr));
        }

        switch (status != null ? status.toUpperCase() : "UNKNOWN") {
            case "COLLECTED", "COMPLETED", "PAID" -> {
                log.info("COD payment collected for transactionId: {}, collector: {}", transactionId, collectorId);
                return builder
                        .success(true)
                        .status(Payment.PaymentStatus.COMPLETED)
                        .paidAt(Instant.now())
                        .build();
            }
            case "DELIVERY_FAILED", "REJECTED" -> {
                log.warn("COD delivery failed for transactionId: {}, note: {}", transactionId, deliveryNote);
                return builder
                        .success(false)
                        .status(Payment.PaymentStatus.FAILED)
                        .errorCode("DELIVERY_FAILED")
                        .errorMessage("Giao hàng thất bại: " + (deliveryNote != null ? deliveryNote : "Không xác định"))
                        .build();
            }
            case "CANCELLED" -> {
                log.info("COD order cancelled for transactionId: {}", transactionId);
                return builder
                        .success(false)
                        .status(Payment.PaymentStatus.CANCELLED)
                        .errorCode("CANCELLED")
                        .errorMessage("Đơn hàng đã bị hủy")
                        .build();
            }
            default -> {
                log.warn("COD callback with unrecognised status '{}' for transactionId: {}", status, transactionId);
                return builder
                        .success(false)
                        .status(Payment.PaymentStatus.PENDING)
                        .errorCode("UNKNOWN_STATUS")
                        .errorMessage("Trạng thái không hợp lệ: " + status)
                        .build();
            }
        }
    }

    @Override
    public boolean verifyCallback(Map<String, String> params) {
        // COD callbacks are internal (from delivery system or admin)
        // Verification is based on source authentication, not signature
        String source = params.get("source");
        boolean valid = "DELIVERY_SYSTEM".equalsIgnoreCase(source) || "ADMIN".equalsIgnoreCase(source);
        if (!valid) {
            log.warn("COD callback rejected - unknown source: {}", source);
        }
        return valid;
    }

    /**
     * Generate unique COD reference number
     */
    private String generateCODReference(Payment payment) {
        // Format: COD{timestamp}_{short_uuid}
        long timestamp = System.currentTimeMillis() / 1000;
        String shortUuid = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "COD" + timestamp + shortUuid;
    }

    /**
     * Calculate COD fee based on configuration
     */
    private BigDecimal calculateCODFee(BigDecimal amount) {
        BigDecimal fee = codConfig.getFixedFee();

        if (codConfig.getFeePercentage() != null && codConfig.getFeePercentage().compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal percentageFee = amount.multiply(codConfig.getFeePercentage()).divide(BigDecimal.valueOf(100), 2, java.math.RoundingMode.HALF_UP);
            fee = fee.add(percentageFee);
        }

        return fee;
    }
}
