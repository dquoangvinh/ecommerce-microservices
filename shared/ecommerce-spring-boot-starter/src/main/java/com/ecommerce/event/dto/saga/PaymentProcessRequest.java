package com.ecommerce.event.dto.saga;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Saga request: process payment for an order.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentProcessRequest implements Serializable {

    private String orderId;
    private String userId;
    /** BigDecimal as string to avoid precision loss. */
    private String amount;
    private String currency;
    private String method;

}
