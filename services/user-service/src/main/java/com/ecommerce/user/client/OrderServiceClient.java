package com.ecommerce.user.client;

import com.ecommerce.user.model.dto.UserOrderSummaryDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Client for inter-service communication with Order Service.
 * Uses RestClient (Spring Boot 4.0 recommended).
 */
@Slf4j
@Component
public class OrderServiceClient {

    private final RestClient restClient;

    public OrderServiceClient(
            RestClient.Builder restClientBuilder,
            @Value("${app.services.order-service.url:http://localhost:8083}") String orderServiceUrl
    ) {
        this.restClient = restClientBuilder
                .baseUrl(orderServiceUrl)
                .build();
    }

    /**
     * Get order history for a user.
     *
     * @param userId User ID
     * @param page Page number (0-indexed)
     * @param size Page size
     * @return List of order summaries
     */
    public List<UserOrderSummaryDto> getUserOrders(UUID userId, int page, int size) {
        log.debug("Fetching orders for user {} from order-service", userId);

        try {
            Map<String, Object> response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/api/v1/admin/orders")
                            .queryParam("userId", userId)
                            .queryParam("page", page)
                            .queryParam("size", size)
                            .build())
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        log.error("Error fetching orders: {} - {}", res.getStatusCode(), res.getStatusText());
                    })
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});

            if (response != null && response.containsKey("data")) {
                Object data = response.get("data");
                if (data instanceof Map<?, ?> pageData) {
                    Object content = pageData.get("content");
                    if (content instanceof List<?> orderList) {
                        return orderList.stream()
                                .filter(Map.class::isInstance)
                                .map(Map.class::cast)
                                .map(this::mapToOrderSummary)
                                .toList();
                    }
                }
            }

            return Collections.emptyList();
        } catch (Exception e) {
            log.error("Failed to fetch orders for user {}: {}", userId, e.getMessage());
            return Collections.emptyList();
        }
    }

    /**
     * Get order count for a user.
     *
     * @param userId User ID
     * @return Number of orders
     */
    public long getUserOrderCount(UUID userId) {
        log.debug("Fetching order count for user {} from order-service", userId);

        try {
            Map<String, Object> response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/api/v1/admin/orders")
                            .queryParam("userId", userId)
                            .queryParam("page", 0)
                            .queryParam("size", 1)
                            .build())
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        log.error("Error fetching order count: {} - {}", res.getStatusCode(), res.getStatusText());
                    })
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});

            if (response != null && response.containsKey("data")) {
                Object data = response.get("data");
                if (data instanceof Map<?, ?> pageData) {
                    Object totalElements = pageData.get("totalElements");
                    if (totalElements instanceof Number num) {
                        return num.longValue();
                    }
                }
            }

            return 0L;
        } catch (Exception e) {
            log.error("Failed to fetch order count for user {}: {}", userId, e.getMessage());
            return 0L;
        }
    }

    @SuppressWarnings("unchecked")
    private UserOrderSummaryDto mapToOrderSummary(Map<String, Object> map) {
        return UserOrderSummaryDto.builder()
                .id(map.get("id") != null ? UUID.fromString(map.get("id").toString()) : null)
                .orderNumber((String) map.get("orderNumber"))
                .status((String) map.get("status"))
                .totalAmount(map.get("totalAmount") != null ?
                        new java.math.BigDecimal(map.get("totalAmount").toString()) : null)
                .currency((String) map.get("currency"))
                .itemCount(map.get("items") instanceof List<?> items ? items.size() : 0)
                .createdAt(parseInstant(map.get("createdAt")))
                .paidAt(parseInstant(map.get("paidAt")))
                .shippedAt(parseInstant(map.get("shippedAt")))
                .deliveredAt(parseInstant(map.get("deliveredAt")))
                .build();
    }

    private java.time.Instant parseInstant(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return java.time.Instant.parse(value.toString());
        } catch (Exception e) {
            return null;
        }
    }
}
