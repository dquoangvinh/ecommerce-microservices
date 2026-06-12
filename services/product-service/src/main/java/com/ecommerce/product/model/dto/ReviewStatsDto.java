package com.ecommerce.product.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

/**
 * DTO for detailed review statistics of a product.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReviewStatsDto {

    private UUID productId;

    /**
     * Total number of reviews (approved only).
     */
    private long totalReviews;

    /**
     * Average rating (1-5 scale).
     */
    private BigDecimal averageRating;

    /**
     * Rating distribution (rating -> count).
     */
    private Map<Integer, Long> ratingDistribution;

    /**
     * Percentage of each rating.
     */
    private Map<Integer, Double> ratingPercentages;

    /**
     * Number of reviews with verified purchases.
     */
    private long verifiedPurchaseCount;

    /**
     * Percentage of verified purchase reviews.
     */
    private double verifiedPurchasePercentage;

    /**
     * Number of reviews with photos/images (future feature).
     */
    private long reviewsWithPhotos;

    /**
     * Number of pending reviews awaiting moderation.
     */
    private long pendingReviewCount;

    /**
     * Number of reviews in the last 30 days.
     */
    private long recentReviewCount;

    /**
     * Average rating in the last 30 days.
     */
    private BigDecimal recentAverageRating;

    /**
     * Rating trend compared to overall (positive/negative/neutral).
     */
    private String ratingTrend;

}
