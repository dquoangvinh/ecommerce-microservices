package com.ecommerce.product.model.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductImageDto {

    private UUID id;

    @NotBlank(message = "Image URL is required")
    private String url;

    private String altText;

    private Integer sortOrder;

    private boolean primary;

}
