package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;

/**
 * Published when inventory is reserved for an order.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryReservedEvent implements Serializable {

    private EventMetadata metadata;
    private String reservationId;
    private String productId;
    private String orderId;
    private String warehouseId;
    private int quantity;
    private Instant expiresAt;

}
