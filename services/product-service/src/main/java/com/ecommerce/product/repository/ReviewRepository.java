package com.ecommerce.product.repository;

import com.ecommerce.product.model.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReviewRepository extends JpaRepository<Review, UUID> {

    Page<Review> findByProductIdAndStatus(UUID productId, Review.ReviewStatus status, Pageable pageable);

    Page<Review> findByUserId(UUID userId, Pageable pageable);

    Optional<Review> findByProductIdAndUserId(UUID productId, UUID userId);

    boolean existsByProductIdAndUserId(UUID productId, UUID userId);

    @Query("SELECT AVG(r.rating) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED'")
    Double calculateAverageRating(@Param("productId") UUID productId);

    @Query("SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED'")
    Integer countApprovedReviews(@Param("productId") UUID productId);

    @Query("SELECT r.rating, COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED' GROUP BY r.rating")
    List<Object[]> getRatingDistribution(@Param("productId") UUID productId);

    List<Review> findByStatus(Review.ReviewStatus status);

    // ==================== Admin Queries ====================

    Page<Review> findByStatus(Review.ReviewStatus status, Pageable pageable);

    @Query("SELECT r FROM Review r WHERE r.product.id = :productId")
    Page<Review> findByProductId(@Param("productId") UUID productId, Pageable pageable);

    @Query("SELECT r FROM Review r WHERE r.product.id = :productId AND r.status = :status")
    Page<Review> findByProductIdAndStatusAdmin(@Param("productId") UUID productId,
                                               @Param("status") Review.ReviewStatus status,
                                               Pageable pageable);

    @Query("SELECT r FROM Review r WHERE LOWER(r.userName) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
           "OR LOWER(r.comment) LIKE LOWER(CONCAT('%', :keyword, '%'))")
    Page<Review> searchByKeyword(@Param("keyword") String keyword, Pageable pageable);

    // ==================== Admin Stats Queries ====================

    /**
     * Count total reviews.
     */
    @Query("SELECT COUNT(r) FROM Review r")
    long countTotalReviews();

    /**
     * Count reviews by status.
     */
    @Query("SELECT COUNT(r) FROM Review r WHERE r.status = :status")
    long countByStatus(@Param("status") Review.ReviewStatus status);

    // ==================== Enhanced Stats Queries ====================

    /**
     * Count approved reviews for a product.
     */
    @Query("SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED'")
    long countApprovedByProductId(@Param("productId") UUID productId);

    /**
     * Count pending reviews for a product.
     */
    @Query("SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = 'PENDING'")
    long countPendingByProductId(@Param("productId") UUID productId);

    /**
     * Count verified purchase reviews for a product.
     */
    @Query("SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED' AND r.verifiedPurchase = true")
    long countVerifiedPurchaseByProductId(@Param("productId") UUID productId);

    /**
     * Count reviews in the last N days.
     */
    @Query("SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED' AND r.createdAt >= :since")
    long countRecentByProductId(@Param("productId") UUID productId, @Param("since") Instant since);

    /**
     * Calculate average rating for recent reviews.
     */
    @Query("SELECT AVG(r.rating) FROM Review r WHERE r.product.id = :productId AND r.status = 'APPROVED' AND r.createdAt >= :since")
    Double calculateRecentAverageRating(@Param("productId") UUID productId, @Param("since") Instant since);

}
