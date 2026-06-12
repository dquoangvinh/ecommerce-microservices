package com.ecommerce.event.dto.saga;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Saga response: payment processing result.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentProcessResponse implements Serializable {

    private String orderId;
    private String paymentId;
    private boolean success;
    private String reason;

}
