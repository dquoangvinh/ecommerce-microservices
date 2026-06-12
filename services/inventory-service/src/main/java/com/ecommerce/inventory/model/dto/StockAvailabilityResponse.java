package com.ecommerce.inventory.model.dto;

import com.ecommerce.inventory.model.entity.InventoryItem;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockAvailabilityResponse {

    private UUID productId;
    private String sku;
    private Integer totalAvailable;
    private Integer totalReserved;
    private Integer totalOnHand;
    private InventoryItem.InventoryStatus status;
    private boolean inStock;
    private List<WarehouseStock> warehouseStocks;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class WarehouseStock {
        private UUID warehouseId;
        private String warehouseName;
        private Integer quantityAvailable;
        private Integer quantityReserved;
        private InventoryItem.InventoryStatus status;
    }

}
