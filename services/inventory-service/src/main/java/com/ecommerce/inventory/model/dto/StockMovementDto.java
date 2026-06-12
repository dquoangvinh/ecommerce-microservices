package com.ecommerce.inventory.model.dto;

import com.ecommerce.inventory.model.entity.StockMovement;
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
public class StockMovementDto {

    private UUID id;
    private UUID inventoryItemId;
    private UUID productId;
    private StockMovement.MovementType movementType;
    private Integer quantity;
    private Integer quantityBefore;
    private Integer quantityAfter;
    private UUID referenceId;
    private String referenceType;
    private String notes;
    private UUID performedBy;
    private Instant createdAt;

}
