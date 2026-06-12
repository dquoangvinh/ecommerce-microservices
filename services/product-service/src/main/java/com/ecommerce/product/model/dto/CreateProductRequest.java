package com.ecommerce.product.model.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.Valid;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateProductRequest {

    @NotBlank(message = "Product name is required")
    @Size(max = 200, message = "Product name cannot exceed 200 characters")
    private String name;

    @Size(max = 5000, message = "Description cannot exceed 5000 characters")
    private String description;

    @Size(max = 500, message = "Short description cannot exceed 500 characters")
    private String shortDescription;

    @Size(max = 50, message = "SKU cannot exceed 50 characters")
    private String sku;

    @DecimalMin(value = "0.01", message = "Price must be greater than 0")
    private BigDecimal price;

    @DecimalMin(value = "0.00", message = "Compare at price must be positive")
    private BigDecimal compareAtPrice;

    private boolean featured;

    private Set<UUID> categoryIds;

    private List<ProductImageDto> images;

    @Valid
    @Size(max = 2, message = "Maximum 2 variant options")
    private List<CreateVariantOptionRequest> variantOptions;

    @Valid
    @Size(max = 100, message = "Maximum 100 variants")
    private List<CreateVariantRequest> variants;

}
