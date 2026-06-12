package com.ecommerce.product.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Response DTO for category data.
 * Contains only fields that should be exposed to clients.
 * Prevents Excessive Data Exposure (OWASP API3:2023).
 *
 * Excludes internal fields:
 * - createdBy, updatedBy (internal audit)
 * - version (optimistic locking internal)
 * - deleted (soft delete internal flag)
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategoryResponse {

    private UUID id;

    private String name;

    private String slug;

    private String description;

    private String imageUrl;

    private UUID parentId;

    private Integer sortOrder;

    private Boolean active;

    private List<CategoryResponse> children;

    private Instant createdAt;

    private Instant updatedAt;

}
