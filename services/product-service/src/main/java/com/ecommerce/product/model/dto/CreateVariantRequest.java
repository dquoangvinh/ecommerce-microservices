package com.ecommerce.product.model.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateVariantRequest {

    @NotNull(message = "Variant price is required")
    @DecimalMin(value = "0.01", message = "Variant price must be greater than 0")
    private BigDecimal price;

    @DecimalMin(value = "0.00", message = "Compare at price must be positive")
    private BigDecimal compareAtPrice;

    @Size(max = 50, message = "SKU cannot exceed 50 characters")
    private String sku;

    private String imageUrl;

    private boolean defaultVariant;

    private Integer sortOrder;

    @NotEmpty(message = "Option values are required")
    private Map<String, String> optionValues;

}
