package com.ecommerce.inventory.model.dto;

import com.ecommerce.inventory.model.entity.StockMovement;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdjustStockRequest {

    @NotNull(message = "Product ID is required")
    private UUID productId;

    @NotNull(message = "Warehouse ID is required")
    private UUID warehouseId;

    @NotNull(message = "Quantity is required")
    private Integer quantity;

    @NotNull(message = "Movement type is required")
    private StockMovement.MovementType movementType;

    private UUID referenceId;
    private String referenceType;
    private String notes;

}
