package com.ecommerce.user.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * DTO for user order summary (from order-service).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserOrderSummaryDto {

    private UUID id;
    private String orderNumber;
    private String status;
    private BigDecimal totalAmount;
    private String currency;
    private int itemCount;
    private Instant createdAt;
    private Instant paidAt;
    private Instant shippedAt;
    private Instant deliveredAt;

}
