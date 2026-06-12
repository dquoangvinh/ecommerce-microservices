package com.ecommerce.product.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.product.model.dto.ReviewDto;
import com.ecommerce.product.model.dto.ReviewStatsDto;
import com.ecommerce.product.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping("/products/{productId}/reviews")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<ReviewDto>> createReview(
            @PathVariable UUID productId,
            @RequestHeader("X-User-Id") UUID userId,
            @RequestHeader(value = "X-User-Email", required = false, defaultValue = "") String userEmail,
            @Valid @RequestBody ReviewDto request) {
        request.setUserId(userId);
        if (request.getUserName() == null || request.getUserName().isBlank()) {
            request.setUserName(userEmail);
        }
        ReviewDto review = reviewService.createReview(productId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(review, "Review submitted successfully"));
    }

    @GetMapping("/products/{productId}/reviews")
    public ResponseEntity<ApiResponse<Page<ReviewDto>>> getProductReviews(
            @PathVariable UUID productId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC)
                    Pageable pageable) {
        Page<ReviewDto> reviews = reviewService.getProductReviews(productId, pageable);
        return ResponseEntity.ok(ApiResponse.success(reviews));
    }

    @GetMapping("/reviews/stats/products/{productId}")
    public ResponseEntity<ApiResponse<ReviewStatsDto>> getDetailedStats(
            @PathVariable UUID productId) {
        ReviewStatsDto stats = reviewService.getDetailedStats(productId);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

}
