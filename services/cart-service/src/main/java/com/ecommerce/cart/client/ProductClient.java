package com.ecommerce.cart.client;

import com.ecommerce.cart.model.dto.ProductInfo;

import java.util.Optional;
import java.util.UUID;

/**
 * Client for communicating with product-service.
 */
public interface ProductClient {

    /**
     * Get product details by ID.
     *
     * @param productId the product ID
     * @return product info if found
     */
    Optional<ProductInfo> getProduct(UUID productId);
}
