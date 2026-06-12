package com.ecommerce.search.event;

import com.ecommerce.search.model.ProductDocument;
import com.ecommerce.search.service.ProductSearchService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class ProductEventConsumer {
    private final ProductSearchService searchService;

    @KafkaListener(topics = "product.created", groupId = "search-service")
    public void handleProductCreated(Map<String, Object> event) {
        log.info("Received product created event: {}", event);
        indexProduct(event);
    }

    @KafkaListener(topics = "product.updated", groupId = "search-service")
    public void handleProductUpdated(Map<String, Object> event) {
        log.info("Received product updated event: {}", event);
        indexProduct(event);
    }

    private void indexProduct(Map<String, Object> event) {
        ProductDocument doc = ProductDocument.builder()
                .id(event.get("productId").toString())
                .productId(UUID.fromString((String) event.get("productId")))
                .name((String) event.get("name"))
                .sku((String) event.get("sku"))
                .price(new BigDecimal(event.get("price").toString()))
                .status((String) event.getOrDefault("status", "ACTIVE"))
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        searchService.indexProduct(doc);
    }
}
