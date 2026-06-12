package com.ecommerce.inventory.model.dto;

import com.ecommerce.inventory.model.entity.InventoryItem;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryItemDto {

    private UUID id;
    private UUID productId;
    private String sku;
    // Denormalized from product-service via Kafka event replication (CQRS
    // read model). Null until the first product.created/updated event for
    // this productId is consumed or the startup backfill runs.
    private String productName;
    private String categoryName;
    private UUID warehouseId;
    private String warehouseName;
    private Integer quantityAvailable;
    private Integer quantityReserved;
    private Integer quantityOnHand;
    private Integer reorderPoint;
    private Integer reorderQuantity;
    private Integer lowStockThreshold;
    private InventoryItem.InventoryStatus status;
    private Instant createdAt;
    private Instant updatedAt;

}
