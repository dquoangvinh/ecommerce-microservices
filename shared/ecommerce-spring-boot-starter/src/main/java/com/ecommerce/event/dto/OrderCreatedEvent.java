package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.util.List;

/**
 * Published when a new order is created.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderCreatedEvent implements Serializable {

    private EventMetadata metadata;
    private String orderId;
    private String orderNumber;
    private String userId;
    private String userEmail;
    /** BigDecimal as string. */
    private String totalAmount;
    private String currency;
    private String paymentMethod;
    private List<OrderItemEvent> items;

}
