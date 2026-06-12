package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Published when inventory drops below threshold.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LowStockEvent implements Serializable {

    private EventMetadata metadata;
    private String inventoryItemId;
    private String productId;
    private String sku;
    private String warehouseId;
    private int currentQuantity;
    private int threshold;
    private String status;

}
