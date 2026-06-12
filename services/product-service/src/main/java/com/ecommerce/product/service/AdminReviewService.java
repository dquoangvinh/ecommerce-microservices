package com.ecommerce.product.service;

import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.product.mapper.ProductMapper;
import com.ecommerce.product.model.dto.ReviewDto;
import com.ecommerce.product.model.entity.Product;
import com.ecommerce.product.model.entity.Review;
import com.ecommerce.product.repository.ProductRepository;
import com.ecommerce.product.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final ProductMapper productMapper;

    @Transactional(readOnly = true)
    public Page<ReviewDto> getReviews(Review.ReviewStatus status, String keyword,
                                      Integer rating, Pageable pageable) {
        Page<Review> reviews;

        if (keyword != null && !keyword.isBlank()) {
            reviews = reviewRepository.searchByKeyword(keyword.trim(), pageable);
        } else if (status != null) {
            reviews = reviewRepository.findByStatus(status, pageable);
        } else {
            reviews = reviewRepository.findAll(pageable);
        }

        return reviews
                .map(review -> {
                    ReviewDto dto = productMapper.toDto(review);
                    dto.setProductName(review.getProduct().getName());
                    return dto;
                });
    }

    @Transactional
    public ReviewDto approveReview(UUID reviewId) {
        log.info("Approving review: {}", reviewId);
        Review review = findReviewOrThrow(reviewId);
        review.setStatus(Review.ReviewStatus.APPROVED);
        Review saved = reviewRepository.save(review);
        updateProductRating(review.getProduct().getId());
        return enrichDto(saved);
    }

    @Transactional
    public ReviewDto rejectReview(UUID reviewId) {
        log.info("Rejecting review: {}", reviewId);
        Review review = findReviewOrThrow(reviewId);
        review.setStatus(Review.ReviewStatus.REJECTED);
        Review saved = reviewRepository.save(review);
        updateProductRating(review.getProduct().getId());
        return enrichDto(saved);
    }

    @Transactional
    public void deleteReview(UUID reviewId) {
        log.info("Admin deleting review: {}", reviewId);
        Review review = findReviewOrThrow(reviewId);
        UUID productId = review.getProduct().getId();
        reviewRepository.delete(review);
        updateProductRating(productId);
    }

    @Transactional(readOnly = true)
    public AdminReviewStatsDto getStats() {
        long total = reviewRepository.countTotalReviews();
        long pending = reviewRepository.countByStatus(Review.ReviewStatus.PENDING);
        long approved = reviewRepository.countByStatus(Review.ReviewStatus.APPROVED);
        long rejected = reviewRepository.countByStatus(Review.ReviewStatus.REJECTED);

        return new AdminReviewStatsDto(total, pending, approved, rejected);
    }

    private Review findReviewOrThrow(UUID reviewId) {
        return reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review", "id", reviewId));
    }

    private ReviewDto enrichDto(Review review) {
        ReviewDto dto = productMapper.toDto(review);
        dto.setProductName(review.getProduct().getName());
        return dto;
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

    public record AdminReviewStatsDto(
            long totalReviews,
            long pendingReviews,
            long approvedReviews,
            long rejectedReviews
    ) {}
}
