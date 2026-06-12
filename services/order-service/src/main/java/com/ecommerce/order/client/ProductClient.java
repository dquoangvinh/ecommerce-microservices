package com.ecommerce.order.client;

import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Client for fetching product details from product-service.
 * Uses Resilience4j circuit breaker + retry for fault tolerance.
 */
@Slf4j
@Component
public class ProductClient {

    private final RestClient restClient;

    public ProductClient(RestClient.Builder restClientBuilder,
                         @Value("${app.services.product-service.url}") String productServiceUrl) {
        this.restClient = restClientBuilder
                .baseUrl(productServiceUrl)
                .build();
    }

    @CircuitBreaker(name = "default", fallbackMethod = "getProductFallback")
    @Retry(name = "default")
    public Optional<ProductInfo> getProduct(UUID productId) {
        log.debug("Fetching product details for productId: {}", productId);
        try {
            ProductInfo product = restClient.get()
                    .uri("/api/internal/products/{productId}", productId)
                    .retrieve()
                    .body(ProductInfo.class);
            return Optional.ofNullable(product);
        } catch (HttpClientErrorException e) {
            // 4xx: product not found — valid business response, don't trigger circuit breaker
            log.warn("Product not found: {} (HTTP {})", productId, e.getStatusCode().value());
            return Optional.empty();
        }
        // 5xx (HttpServerErrorException) and connection errors (ResourceAccessException)
        // propagate to @Retry → @CircuitBreaker → fallback
    }

    private Optional<ProductInfo> getProductFallback(UUID productId, Exception e) {
        log.warn("Circuit breaker fallback for product {}: {}", productId, e.getMessage());
        return Optional.empty();
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ProductInfo {
        private UUID id;
        private String name;
        private String slug;
        private String sku;
        private BigDecimal price;
        private String categoryName;
        private String thumbnailUrl;
        private List<ProductImage> images;

        public String getPrimaryImageUrl() {
            if (thumbnailUrl != null) return thumbnailUrl;
            if (images == null || images.isEmpty()) return null;
            return images.stream()
                    .filter(img -> Boolean.TRUE.equals(img.getPrimary()))
                    .findFirst()
                    .orElse(images.get(0))
                    .getUrl();
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductImage {
        private String url;
        private Boolean primary;
    }
}
