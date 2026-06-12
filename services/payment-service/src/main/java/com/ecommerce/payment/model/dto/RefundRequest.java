package com.ecommerce.payment.model.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RefundRequest {

    @NotBlank(message = "Refund reason is required")
    private String reason;

    /**
     * Optional: refund amount for partial refunds.
     * If null, full refund is applied.
     */
    private BigDecimal amount;

}
