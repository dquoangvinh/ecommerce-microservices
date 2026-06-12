package com.ecommerce.product.model.dto;

import com.ecommerce.product.model.entity.Review;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReviewDto {

    private UUID id;

    private UUID productId;

    private UUID userId;

    private String userName;

    @NotNull(message = "Rating is required")
    @Min(value = 1, message = "Rating must be at least 1")
    @Max(value = 5, message = "Rating cannot exceed 5")
    private Integer rating;

    @Size(max = 200, message = "Title cannot exceed 200 characters")
    private String title;

    @Size(max = 2000, message = "Comment cannot exceed 2000 characters")
    private String comment;

    private Review.ReviewStatus status;

    private Boolean verifiedPurchase;

    private Instant createdAt;

    // Admin-only field (not mapped by MapStruct, set manually)
    private String productName;

}
