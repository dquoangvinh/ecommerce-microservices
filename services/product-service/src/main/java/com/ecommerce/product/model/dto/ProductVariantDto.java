package com.ecommerce.product.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductVariantDto {

    private UUID id;
    private String sku;
    private BigDecimal price;
    private BigDecimal compareAtPrice;
    private String imageUrl;
    @JsonProperty("isDefault")
    private boolean defaultVariant;
    private boolean active;
    private Integer sortOrder;
    private Map<String, String> optionValues;

}
