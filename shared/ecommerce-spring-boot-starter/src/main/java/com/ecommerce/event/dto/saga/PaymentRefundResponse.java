package com.ecommerce.event.dto.saga;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Saga response: payment refund result.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentRefundResponse implements Serializable {

    private String orderId;
    private boolean success;
    private String reason;

}
