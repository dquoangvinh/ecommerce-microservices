package com.ecommerce.inventory.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.util.UUID;

/**
 * Minimal product-service client used only by the one-time CQRS backfill
 * ({@code ProductCacheBackfillRunner}). Steady-state updates flow through
 * Kafka event replication ({@code ProductCatalogEventConsumer}) — this HTTP
 * call is a bootstrap mechanism for rows that already existed before the
 * denormalization columns were added.
 *
 * <p>Mirrors the internal endpoint used by order-service ({@code ProductClient}):
 * {@code GET /api/internal/products/{productId}}.
 */
@Slf4j
@Component
public class ProductCatalogClient {

    private final RestClient restClient;

    public ProductCatalogClient(@Value("${app.services.product-service.url:http://localhost:8082}") String productServiceUrl) {
        // Construct RestClient directly — inventory-service isn't a web consumer,
        // so Spring doesn't auto-provide a RestClient.Builder bean. Building our
        // own keeps the dependency graph closed with just spring-web.
        this.restClient = RestClient.builder()
                .baseUrl(productServiceUrl)
                .build();
    }

    @CircuitBreaker(name = "default", fallbackMethod = "fetchFallback")
    @Retry(name = "default")
    public FetchResult fetch(UUID productId) {
        try {
            ProductBrief product = restClient.get()
                    .uri("/api/internal/products/{productId}", productId)
                    .retrieve()
                    .body(ProductBrief.class);
            return product != null
                    ? new FetchResult.Found(product)
                    : new FetchResult.NotFound();
        } catch (HttpClientErrorException e) {
            HttpStatusCode status = e.getStatusCode();
            if (status.is4xxClientError()) {
                log.warn("Product not found during backfill: {} (HTTP {})", productId, status.value());
                return new FetchResult.NotFound();
            }
            throw e;
        }
    }

    @SuppressWarnings("unused") // signature required by @CircuitBreaker fallbackMethod
    private FetchResult fetchFallback(UUID productId, Throwable e) {
        log.warn("Product backfill fallback for {}: {}", productId, e.getMessage());
        return new FetchResult.Unavailable();
    }

    /**
     * Three-state fetch outcome so callers can distinguish "product truly gone"
     * (→ Reconciliation Pattern: soft-delete the inventory row) from "transient
     * failure" (→ retry on next schedule) from "found" (→ update cache).
     */
    public sealed interface FetchResult {
        record Found(ProductBrief product) implements FetchResult {}
        record NotFound() implements FetchResult {}
        record Unavailable() implements FetchResult {}
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ProductBrief {
        private UUID id;
        private String name;
        private String categoryName;
    }
}
