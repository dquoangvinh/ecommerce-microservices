package com.ecommerce.cart.client;

import com.ecommerce.cart.model.dto.ProductInfo;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Optional;
import java.util.UUID;

/**
 * Implementation of ProductClient using Spring RestClient.
 * Calls product-service internal API to fetch product details.
 */
@Slf4j
@Component
public class ProductClientImpl implements ProductClient {

    private final RestClient restClient;

    public ProductClientImpl(@Value("${app.services.product-service.url}") String productServiceUrl) {
        this.restClient = RestClient.builder()
                .baseUrl(productServiceUrl)
                .build();
    }

    @Override
    public Optional<ProductInfo> getProduct(UUID productId) {
        log.debug("Fetching product details for productId: {}", productId);
        try {
            ProductInfo product = restClient.get()
                    .uri("/api/internal/products/{productId}", productId)
                    .retrieve()
                    .onStatus(HttpStatusCode::is4xxClientError, (request, response) -> {
                        log.warn("Product not found: {}", productId);
                    })
                    .body(ProductInfo.class);
            return Optional.ofNullable(product);
        } catch (Exception e) {
            log.error("Error fetching product {}: {}", productId, e.getMessage());
            return Optional.empty();
        }
    }
}
