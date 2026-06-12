package com.ecommerce.payment.model.dto;

import com.ecommerce.payment.model.entity.Refund;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RefundDto {

    private UUID id;
    private UUID paymentId;
    private UUID orderId;
    private BigDecimal amount;
    private String reason;
    private Refund.RefundStatus status;
    private Refund.RefundType refundType;
    private String providerRefundId;
    private String initiatedBy;
    private Instant processedAt;
    private Instant createdAt;

}
