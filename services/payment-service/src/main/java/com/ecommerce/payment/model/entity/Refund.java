package com.ecommerce.payment.model.entity;

import com.ecommerce.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "refunds")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @SuperBuilder
public class Refund extends BaseEntity {

    @Column(name = "payment_id", nullable = false)
    private UUID paymentId;

    @Column(name = "order_id", nullable = false)
    private UUID orderId;

    @Column(name = "amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal amount;

    @Column(name = "reason", length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private RefundStatus status = RefundStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "refund_type", nullable = false)
    @Builder.Default
    private RefundType refundType = RefundType.FULL;

    /**
     * Provider's refund transaction ID.
     * In production, this would be returned by VNPay/MoMo refund API.
     */
    @Column(name = "provider_refund_id", length = 100)
    private String providerRefundId;

    @Column(name = "initiated_by", length = 100)
    private String initiatedBy;

    @Column(name = "processed_at")
    private Instant processedAt;

    public enum RefundStatus { PENDING, COMPLETED, FAILED }
    public enum RefundType { FULL, PARTIAL }
}
