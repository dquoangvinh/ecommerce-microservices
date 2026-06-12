package com.ecommerce.inventory.model.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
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
public class BatchStockAvailabilityRequest {

    @NotEmpty(message = "Product IDs list cannot be empty")
    @Size(max = 50, message = "Maximum 50 products per batch request")
    private List<UUID> productIds;
}
