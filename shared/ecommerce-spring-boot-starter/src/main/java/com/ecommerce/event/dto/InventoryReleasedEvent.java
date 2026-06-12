package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Published when reserved inventory is released.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryReleasedEvent implements Serializable {

    private EventMetadata metadata;
    private String reservationId;
    private String productId;
    private String orderId;
    private String warehouseId;
    private int quantity;
    private String reason;

}
