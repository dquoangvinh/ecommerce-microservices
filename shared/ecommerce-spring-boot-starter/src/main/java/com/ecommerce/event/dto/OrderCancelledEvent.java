package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;

/**
 * Published when an order is cancelled.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderCancelledEvent implements Serializable {

    private EventMetadata metadata;
    private String orderId;
    private String orderNumber;
    private String userId;
    private String userEmail;
    private String reason;
    private Instant cancelledAt;

}
