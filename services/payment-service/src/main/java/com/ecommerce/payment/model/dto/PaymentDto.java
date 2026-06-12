package com.ecommerce.payment.model.dto;

import com.ecommerce.payment.model.entity.Payment;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * DTO for Payment response
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentDto {

    private UUID id;
    private UUID orderId;
    private UUID userId;
    private BigDecimal amount;
    private String currency;
    private Payment.PaymentMethod method;
    private Payment.PaymentStatus status;
    private String transactionId;
    private String gatewayResponse;
    private String paymentUrl;
    private String qrCodeUrl;
    private String bankCode;
    private Instant expiredAt;
    private Instant paidAt;
    private Instant createdAt;
    private Instant updatedAt;

    // Bank transfer enrichment (populated from config, not entity)
    private String accountNumber;
    private String accountName;

}
