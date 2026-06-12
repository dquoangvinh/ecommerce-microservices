package com.ecommerce.cart.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Product information fetched from product-service.
 * Contains only the fields needed for cart operations.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductInfo {
    private UUID id;
    private String name;
    private String slug;
    private String sku;
    private BigDecimal price;
    private List<ProductImageInfo> images;

    /**
     * Get the primary image URL (first image or null).
     */
    public String getPrimaryImageUrl() {
        if (images == null || images.isEmpty()) {
            return null;
        }
        return images.stream()
                .filter(ProductImageInfo::isPrimary)
                .findFirst()
                .map(ProductImageInfo::getUrl)
                .orElse(images.get(0).getUrl());
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductImageInfo {
        private String url;
        private boolean primary;
    }
}
