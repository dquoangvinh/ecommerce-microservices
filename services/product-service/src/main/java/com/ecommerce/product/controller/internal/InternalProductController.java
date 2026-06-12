package com.ecommerce.product.controller.internal;

import com.ecommerce.product.model.dto.ProductDto;
import com.ecommerce.product.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Internal API for service-to-service communication.
 * These endpoints are not exposed through the API Gateway to external clients.
 */
@RestController
@RequestMapping("/api/internal/products")
@RequiredArgsConstructor
public class InternalProductController {

    private final ProductService productService;

    /**
     * Get a single product by ID (internal use).
     *
     * @param productId The product ID
     * @return Product details
     */
    @GetMapping("/{productId}")
    public ProductDto getProduct(@PathVariable UUID productId) {
        return productService.getProductById(productId);
    }
}
