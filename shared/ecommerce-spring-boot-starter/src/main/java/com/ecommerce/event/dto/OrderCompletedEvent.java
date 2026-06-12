package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;
import java.util.List;

/**
 * Published when an order is completed.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderCompletedEvent implements Serializable {

    private EventMetadata metadata;
    private String orderId;
    private String orderNumber;
    private String userId;
    /** BigDecimal as string. */
    private String totalAmount;
    private Instant completedAt;
    private List<OrderItemEvent> items;

}
