package com.ecommerce.cart.model;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Cart item model with backward-compatible JSON serialization.
 *
 * <p>Uses @JsonAlias to support deserialization of legacy field names from Redis cache.
 * This ensures smooth schema evolution without data migration.</p>
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class CartItem {

    @NotNull(message = "Product ID is required")
    private UUID productId;

    @NotBlank(message = "Product name is required")
    private String productName;

    @NotBlank(message = "Product slug is required")
    private String productSlug;

    /**
     * Product SKU - serializes as "sku" but accepts legacy names during deserialization.
     */
    @JsonProperty("sku")
    @JsonAlias({"productSku", "product_sku"})  // Solution 1: Accept legacy field names
    @NotBlank(message = "Product SKU is required")
    private String productSku;

    /**
     * Product image URL - serializes as "productImage" but accepts legacy names.
     */
    @JsonProperty("productImage")
    @JsonAlias({"productImageUrl", "image_url", "imageUrl"})  // Solution 1: Accept legacy field names
    private String productImageUrl;

    @NotNull(message = "Quantity is required")
    @Min(value = 1, message = "Quantity must be at least 1")
    private Integer quantity;

    /**
     * Unit price - serializes as "price" but accepts legacy names.
     */
    @JsonProperty("price")
    @JsonAlias({"unitPrice", "unit_price"})  // Solution 1: Accept legacy field names
    @NotNull(message = "Unit price is required")
    @DecimalMin(value = "0.01", message = "Unit price must be at least 0.01")
    private BigDecimal unitPrice;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public BigDecimal getSubtotal() {
        if (unitPrice == null || quantity == null) {
            return BigDecimal.ZERO;
        }
        return unitPrice.multiply(BigDecimal.valueOf(quantity));
    }
}
