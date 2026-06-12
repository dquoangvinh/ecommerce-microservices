package com.ecommerce.inventory.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryStatsDto {

    private long totalItems;
    private long inStockCount;
    private long lowStockCount;
    private long outOfStockCount;
    private long discontinuedCount;
    private long totalQuantityOnHand;
    private long totalQuantityReserved;
    private long totalQuantityAvailable;

}
