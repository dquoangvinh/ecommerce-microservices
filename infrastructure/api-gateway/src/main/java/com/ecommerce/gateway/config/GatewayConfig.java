package com.ecommerce.gateway.config;

import com.ecommerce.gateway.filter.UserIdentityHeaderFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.server.mvc.handler.GatewayRouterFunctions;
import org.springframework.cloud.gateway.server.mvc.handler.HandlerFunctions;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.function.RouterFunction;
import org.springframework.web.servlet.function.ServerResponse;

import static org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions.addRequestHeader;
import static org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions.uri;
import static org.springframework.cloud.gateway.server.mvc.filter.CircuitBreakerFilterFunctions.circuitBreaker;
import static org.springframework.cloud.gateway.server.mvc.filter.RetryFilterFunctions.retry;
import static org.springframework.cloud.gateway.server.mvc.predicate.GatewayRequestPredicates.path;

/**
 * Java-based route configuration for Spring Cloud Gateway MVC.
 * Uses RouterFunction with Virtual Threads support (Java 21+).
 *
 * <p>Filter ordering: circuitBreaker is declared BEFORE retry so that the CB wraps
 * the entire retry chain. All retry attempts for a single request count as one call
 * in the CB sliding window, preventing retry amplification from prematurely opening
 * the circuit.</p>
 *
 * <p>Service URIs are externalized to properties (12-Factor App):
 * <ul>
 *   <li>Local dev: defaults to localhost (application.yml)</li>
 *   <li>Docker: override via environment variables in docker-compose.yml</li>
 * </ul>
 */
@Configuration
public class GatewayConfig {

    private final String userServiceUri;
    private final String productServiceUri;
    private final String orderServiceUri;
    private final String paymentServiceUri;
    private final String inventoryServiceUri;
    private final String cartServiceUri;
    private final String searchServiceUri;
    private final String recommendationServiceUri;
    private final String gatewaySecret;

    public GatewayConfig(
            @Value("${app.routes.user-service:http://localhost:8081}") String userServiceUri,
            @Value("${app.routes.product-service:http://localhost:8082}") String productServiceUri,
            @Value("${app.routes.order-service:http://localhost:8083}") String orderServiceUri,
            @Value("${app.routes.payment-service:http://localhost:8084}") String paymentServiceUri,
            @Value("${app.routes.inventory-service:http://localhost:8085}") String inventoryServiceUri,
            @Value("${app.routes.cart-service:http://localhost:8086}") String cartServiceUri,
            @Value("${app.routes.search-service:http://localhost:8088}") String searchServiceUri,
            @Value("${app.routes.recommendation-service:http://localhost:8092}") String recommendationServiceUri,
            @Value("${app.gateway-secret:change-me-in-production}") String gatewaySecret) {
        this.userServiceUri = userServiceUri;
        this.productServiceUri = productServiceUri;
        this.orderServiceUri = orderServiceUri;
        this.paymentServiceUri = paymentServiceUri;
        this.inventoryServiceUri = inventoryServiceUri;
        this.cartServiceUri = cartServiceUri;
        this.searchServiceUri = searchServiceUri;
        this.recommendationServiceUri = recommendationServiceUri;
        this.gatewaySecret = gatewaySecret;
    }

    @Bean
    public RouterFunction<ServerResponse> gatewayRoutes() {
        return GatewayRouterFunctions.route("user-service-v1")
                .route(path("/api/v1/users", "/api/v1/users/**", "/api/v1/auth/**", "/api/v1/admin/users", "/api/v1/admin/users/**"), HandlerFunctions.http())
                .before(uri(userServiceUri))
                .filter(circuitBreaker(config -> config
                        .setId("user-service-cb")
                        .setFallbackUri("forward:/fallback/user-service")))
                // Retry restricted to idempotent methods (GET/HEAD).
                // Unrestricted retry corrupts the buffered request body on
                // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                // 404/Invalid HTTP request even on the first attempt.
                .filter(retry(config -> config
                        .setRetries(3)
                        .setMethods(java.util.Set.of(
                                org.springframework.http.HttpMethod.GET,
                                org.springframework.http.HttpMethod.HEAD))))
                .build()

                .and(GatewayRouterFunctions.route("product-service-v1")
                        .route(path("/api/v1/products", "/api/v1/products/**", "/api/v1/categories", "/api/v1/categories/**", "/api/v1/reviews", "/api/v1/reviews/**", "/api/v1/admin/products", "/api/v1/admin/products/**", "/api/v1/admin/reviews", "/api/v1/admin/reviews/**", "/api/v1/upload", "/api/v1/upload/**"), HandlerFunctions.http())
                        .before(uri(productServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("product-service-cb")
                                .setFallbackUri("forward:/fallback/product-service")))
                        // Retry restricted to idempotent methods (GET/HEAD).
                        // Unrestricted retry corrupts the buffered request body on
                        // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                        // 404/Invalid HTTP request even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build())

                .and(GatewayRouterFunctions.route("inventory-service-v1")
                        .route(path("/api/v1/inventory", "/api/v1/inventory/**", "/api/v1/admin/inventory", "/api/v1/admin/inventory/**"), HandlerFunctions.http())
                        .before(uri(inventoryServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("inventory-service-cb")
                                .setFallbackUri("forward:/fallback/inventory-service")))
                        // Retry restricted to idempotent methods (GET/HEAD).
                        // Unrestricted retry corrupts the buffered request body on
                        // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                        // 404/Invalid HTTP request even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build())

                .and(GatewayRouterFunctions.route("order-service-v1")
                        .route(path("/api/v1/orders", "/api/v1/orders/**", "/api/v1/admin/orders", "/api/v1/admin/orders/**"), HandlerFunctions.http())
                        .before(uri(orderServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("order-service-cb")
                                .setFallbackUri("forward:/fallback/order-service")))
                        // Retry restricted to idempotent methods (GET/HEAD).
                        // Unrestricted retry corrupts the buffered request body on
                        // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                        // 404/Invalid HTTP request even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build())

                .and(GatewayRouterFunctions.route("payment-service-v1")
                        .route(path("/api/v1/payments", "/api/v1/payments/**", "/api/v1/admin/payments", "/api/v1/admin/payments/**"), HandlerFunctions.http())
                        .before(uri(paymentServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("payment-service-cb")
                                .setFallbackUri("forward:/fallback/payment-service")))
                        // Retry restricted to idempotent methods (GET/HEAD).
                        // Unrestricted retry corrupts the buffered request body on
                        // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                        // 404/Invalid HTTP request even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build())

                // Payment webhooks (SePay, VNPay, MoMo, COD) — no circuit breaker/retry for webhooks
                .and(GatewayRouterFunctions.route("payment-webhooks")
                        .route(path("/api/v1/webhooks", "/api/v1/webhooks/**"), HandlerFunctions.http())
                        .before(uri(paymentServiceUri))
                        .build())

                .and(GatewayRouterFunctions.route("cart-service-v1")
                        .route(path("/api/v1/cart", "/api/v1/cart/**"), HandlerFunctions.http())
                        .before(uri(cartServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("cart-service-cb")
                                .setFallbackUri("forward:/fallback/cart-service")))
                        // Retry restricted to idempotent methods (GET/HEAD).
                        // Unrestricted retry corrupts the buffered request body on
                        // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                        // 404/Invalid HTTP request even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build())

                .and(GatewayRouterFunctions.route("search-service-v1")
                        .route(path("/api/v1/search", "/api/v1/search/**", "/api/v1/admin/search", "/api/v1/admin/search/**"), HandlerFunctions.http())
                        .before(uri(searchServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("search-service-cb")
                                .setFallbackUri("forward:/fallback/search-service")))
                        // Retry restricted to idempotent methods (GET/HEAD).
                        // Unrestricted retry corrupts the buffered request body on
                        // POST/PUT/DELETE (spring-cloud-gateway#3336) — manifested as
                        // 404/Invalid HTTP request even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build())

                .and(GatewayRouterFunctions.route("recommendation-service-v1")
                        .route(path("/api/v1/recommendations", "/api/v1/recommendations/**", "/api/v1/admin/recommendations", "/api/v1/admin/recommendations/**"), HandlerFunctions.http())
                        .before(addRequestHeader("X-Gateway-Secret", gatewaySecret))
                        // X-User-* headers are injected by AuthenticatedUserHeaderFilter
                        // (OncePerRequestFilter + HttpServletRequestWrapper) which works for ALL
                        // methods including POST. Do NOT use ServerRequest.from(request).build()
                        // here — it's broken for POST per spring-cloud-gateway#3380: the rebuilt
                        // request loses its body, causing upstream uvicorn to reject with
                        // "Invalid HTTP request received".
                        .before(uri(recommendationServiceUri))
                        .filter(circuitBreaker(config -> config
                                .setId("recommendation-service-cb")
                                .setFallbackUri("forward:/fallback/recommendation-service")))
                        // Retry restricted to idempotent methods (GET/HEAD). Retrying POST like
                        // /track triggers spring-cloud-gateway#3336: the retry filter caches the
                        // request body which corrupts the stream forwarded to uvicorn on POST,
                        // producing "Invalid HTTP request received" even on the first attempt.
                        .filter(retry(config -> config
                                .setRetries(3)
                                .setMethods(java.util.Set.of(
                                        org.springframework.http.HttpMethod.GET,
                                        org.springframework.http.HttpMethod.HEAD))))
                        .build());
    }

}
