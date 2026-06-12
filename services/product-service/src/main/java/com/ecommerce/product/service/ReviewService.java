package com.ecommerce.product.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.product.mapper.ProductMapper;
import com.ecommerce.product.model.dto.ReviewDto;
import com.ecommerce.product.model.dto.ReviewStatsDto;
import com.ecommerce.product.model.entity.Product;
import com.ecommerce.product.model.entity.Review;
import com.ecommerce.product.repository.ProductRepository;
import com.ecommerce.product.repository.PurchaseRecordRepository;
import com.ecommerce.product.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final ProductMapper productMapper;
    private final PurchaseRecordRepository purchaseRecordRepository;

    @Transactional
    public ReviewDto createReview(UUID productId, ReviewDto request) {
        log.info("Creating review for product: {}", productId);

        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));

        if (reviewRepository.existsByProductIdAndUserId(productId, request.getUserId())) {
            throw new BusinessException("User has already reviewed this product");
        }

        if (!purchaseRecordRepository.existsByUserIdAndProductId(request.getUserId(), productId)) {
            throw new BusinessException(
                    "Bạn cần mua sản phẩm này trước khi đánh giá",
                    "PURCHASE_REQUIRED",
                    HttpStatus.FORBIDDEN);
        }

        Review review = new Review();
        review.setProduct(product);
        review.setUserId(request.getUserId());
        review.setUserName(request.getUserName());
        review.setRating(request.getRating());
        review.setTitle(request.getTitle());
        review.setComment(request.getComment());
        review.setVerifiedPurchase(true);
        review.setStatus(Review.ReviewStatus.APPROVED);

        Review savedReview = reviewRepository.save(review);

        // Update product rating
        updateProductRating(productId);

        log.info("Review created with id: {}", savedReview.getId());
        return productMapper.toDto(savedReview);
    }

    @Transactional
    public ReviewDto updateReview(UUID reviewId, ReviewDto request) {
        log.info("Updating review: {}", reviewId);

        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review", "id", reviewId));

        if (request.getRating() != null) {
            review.setRating(request.getRating());
        }
        if (request.getTitle() != null) {
            review.setTitle(request.getTitle());
        }
        if (request.getComment() != null) {
            review.setComment(request.getComment());
        }

        Review updatedReview = reviewRepository.save(review);

        // Update product rating if rating changed
        updateProductRating(review.getProduct().getId());

        log.info("Review updated: {}", reviewId);
        return productMapper.toDto(updatedReview);
    }

    @Transactional(readOnly = true)
    public ReviewDto getReviewById(UUID reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review", "id", reviewId));
        return productMapper.toDto(review);
    }

    @Transactional(readOnly = true)
    public Page<ReviewDto> getProductReviews(UUID productId, Pageable pageable) {
        return reviewRepository.findByProductIdAndStatus(productId, Review.ReviewStatus.APPROVED, pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Map<Integer, Long> getRatingDistribution(UUID productId) {
        List<Object[]> distribution = reviewRepository.getRatingDistribution(productId);
        Map<Integer, Long> result = new HashMap<>();

        // Initialize all ratings to 0
        for (int i = 1; i <= 5; i++) {
            result.put(i, 0L);
        }

        // Populate with actual counts
        for (Object[] row : distribution) {
            Integer rating = (Integer) row[0];
            Long count = (Long) row[1];
            result.put(rating, count);
        }

        return result;
    }

    @Transactional
    public void deleteReview(UUID reviewId) {
        log.info("Deleting review: {}", reviewId);

        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review", "id", reviewId));

        UUID productId = review.getProduct().getId();
        reviewRepository.delete(review);

        // Update product rating
        updateProductRating(productId);

        log.info("Review deleted: {}", reviewId);
    }

    private void updateProductRating(UUID productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));

        Double avgRating = reviewRepository.calculateAverageRating(productId);
        Integer reviewCount = reviewRepository.countApprovedReviews(productId);

        product.setAverageRating(avgRating != null
                ? BigDecimal.valueOf(avgRating).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO);
        product.setReviewCount(reviewCount != null ? reviewCount : 0);

        productRepository.save(product);
    }

    // ==================== Stats Methods ====================

    @Transactional(readOnly = true)
    public ReviewStatsDto getDetailedStats(UUID productId) {
        log.debug("Getting detailed review stats for product: {}", productId);

        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product", "id", productId);
        }

        long totalReviews = reviewRepository.countApprovedByProductId(productId);
        Double avgRating = reviewRepository.calculateAverageRating(productId);
        Map<Integer, Long> ratingDistribution = getRatingDistribution(productId);

        Map<Integer, Double> ratingPercentages = new HashMap<>();
        for (int i = 1; i <= 5; i++) {
            double percentage = totalReviews > 0
                    ? (ratingDistribution.get(i) * 100.0) / totalReviews
                    : 0.0;
            ratingPercentages.put(i, Math.round(percentage * 100.0) / 100.0);
        }

        long verifiedCount = reviewRepository.countVerifiedPurchaseByProductId(productId);
        double verifiedPercentage = totalReviews > 0
                ? (verifiedCount * 100.0) / totalReviews
                : 0.0;

        long pendingCount = reviewRepository.countPendingByProductId(productId);

        Instant thirtyDaysAgo = Instant.now().minus(30, ChronoUnit.DAYS);
        long recentCount = reviewRepository.countRecentByProductId(productId, thirtyDaysAgo);
        Double recentAvgRating = reviewRepository.calculateRecentAverageRating(productId, thirtyDaysAgo);

        String ratingTrend = "neutral";
        if (avgRating != null && recentAvgRating != null) {
            double diff = recentAvgRating - avgRating;
            if (diff > 0.2) {
                ratingTrend = "positive";
            } else if (diff < -0.2) {
                ratingTrend = "negative";
            }
        }

        return ReviewStatsDto.builder()
                .productId(productId)
                .totalReviews(totalReviews)
                .averageRating(avgRating != null
                        ? BigDecimal.valueOf(avgRating).setScale(2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO)
                .ratingDistribution(ratingDistribution)
                .ratingPercentages(ratingPercentages)
                .verifiedPurchaseCount(verifiedCount)
                .verifiedPurchasePercentage(Math.round(verifiedPercentage * 100.0) / 100.0)
                .reviewsWithPhotos(0)
                .pendingReviewCount(pendingCount)
                .recentReviewCount(recentCount)
                .recentAverageRating(recentAvgRating != null
                        ? BigDecimal.valueOf(recentAvgRating).setScale(2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO)
                .ratingTrend(ratingTrend)
                .build();
    }

}
