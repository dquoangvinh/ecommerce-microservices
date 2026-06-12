package com.ecommerce.product.model.dto;

import com.ecommerce.product.model.entity.Product;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductDto {

    private UUID id;

    private String name;
    private String slug;
    private String description;
    private String shortDescription;
    private String sku;
    private BigDecimal price;
    private BigDecimal compareAtPrice;
    private Product.ProductStatus status;
    private boolean featured;
    private Set<CategoryDto> categories;
    private List<ProductImageDto> images;
    private BigDecimal averageRating;
    private Integer reviewCount;
    private List<ProductVariantOptionDto> variantOptions;
    private List<ProductVariantDto> variants;
    private Instant createdAt;
    private Instant updatedAt;

}
