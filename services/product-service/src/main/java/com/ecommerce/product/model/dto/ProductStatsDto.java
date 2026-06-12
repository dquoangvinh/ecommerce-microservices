package com.ecommerce.product.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * DTO for product statistics (Admin Dashboard).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductStatsDto {

    // Total counts
    private long totalProducts;
    private long activeProducts;
    private long draftProducts;
    private long archivedProducts;
    private long outOfStockProducts;

    // Category breakdown
    private long totalCategories;
    private long activeCategories;

    // Review stats
    private long totalReviews;
    private long pendingReviews;
    private long approvedReviews;
    private long rejectedReviews;

    // Products by status
    private Map<String, Long> productsByStatus;

    // New products by time period
    private long newProductsToday;
    private long newProductsThisWeek;
    private long newProductsThisMonth;

    // Featured products count
    private long featuredProducts;
}
