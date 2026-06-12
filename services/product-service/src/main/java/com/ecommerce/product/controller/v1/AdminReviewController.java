package com.ecommerce.product.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.product.model.dto.ReviewDto;
import com.ecommerce.product.model.entity.Review;
import com.ecommerce.product.service.AdminReviewService;
import com.ecommerce.product.service.AdminReviewService.AdminReviewStatsDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/reviews")
@RequiredArgsConstructor
public class AdminReviewController {

    private final AdminReviewService adminReviewService;

    @GetMapping
    public ResponseEntity<ApiResponse<Page<ReviewDto>>> getReviews(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Integer rating,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        log.debug("Admin listing reviews: status={}, keyword={}", status, keyword);
        Review.ReviewStatus reviewStatus = status != null ? Review.ReviewStatus.valueOf(status) : null;
        Page<ReviewDto> reviews = adminReviewService.getReviews(reviewStatus, keyword, rating, pageable);
        return ResponseEntity.ok(ApiResponse.success(reviews));
    }

    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<AdminReviewStatsDto>> getStats() {
        log.debug("Admin getting review stats");
        AdminReviewStatsDto stats = adminReviewService.getStats();
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @PatchMapping("/{id}/approve")
    public ResponseEntity<ApiResponse<ReviewDto>> approveReview(@PathVariable UUID id) {
        log.info("Admin approving review: {}", id);
        ReviewDto review = adminReviewService.approveReview(id);
        return ResponseEntity.ok(ApiResponse.success(review, "Review approved"));
    }

    @PatchMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<ReviewDto>> rejectReview(@PathVariable UUID id) {
        log.info("Admin rejecting review: {}", id);
        ReviewDto review = adminReviewService.rejectReview(id);
        return ResponseEntity.ok(ApiResponse.success(review, "Review rejected"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteReview(@PathVariable UUID id) {
        log.info("Admin deleting review: {}", id);
        adminReviewService.deleteReview(id);
        return ResponseEntity.ok(ApiResponse.success(null, "Review deleted"));
    }
}
