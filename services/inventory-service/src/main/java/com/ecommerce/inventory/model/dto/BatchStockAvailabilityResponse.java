package com.ecommerce.inventory.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BatchStockAvailabilityResponse {

    private Map<UUID, StockAvailabilityResponse> availabilities;
}
