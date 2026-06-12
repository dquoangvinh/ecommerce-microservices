package com.ecommerce.loadtest.simulations;

import io.gatling.javaapi.core.ChainBuilder;
import io.gatling.javaapi.core.ScenarioBuilder;
import io.gatling.javaapi.core.Simulation;
import io.gatling.javaapi.http.HttpProtocolBuilder;

import java.time.Duration;
import java.util.Iterator;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Stream;

import static io.gatling.javaapi.core.CoreDsl.*;
import static io.gatling.javaapi.http.HttpDsl.*;

/**
 * Gatling load test simulation for Product Service.
 * Tests product listing, search, and detail views.
 */
public class ProductServiceSimulation extends Simulation {

    // Configuration
    private static final String BASE_URL = System.getProperty("gatling.baseUrl", "http://localhost:8080");
    private static final int USERS = Integer.getInteger("gatling.users", 10);
    private static final int DURATION_SECONDS = Integer.getInteger("gatling.duration", 60);

    // HTTP Protocol
    private final HttpProtocolBuilder httpProtocol = http
            .baseUrl(BASE_URL)
            .acceptHeader("application/json")
            .contentTypeHeader("application/json")
            .userAgentHeader("Gatling Load Test");

    // Feeders
    private final Iterator<Map<String, Object>> productFeeder = Stream.generate(() -> {
        String uniqueId = UUID.randomUUID().toString().substring(0, 8);
        return Map.of(
                "productName", (Object) ("Product " + uniqueId),
                "sku", "SKU-" + uniqueId.toUpperCase(),
                "price", ThreadLocalRandom.current().nextDouble(10.0, 1000.0),
                "quantity", ThreadLocalRandom.current().nextInt(1, 100),
                "categoryId", UUID.randomUUID().toString()
        );
    }).iterator();

    private final Iterator<Map<String, Object>> searchFeeder = Stream.generate(() -> {
        String[] keywords = {"phone", "laptop", "tablet", "headphones", "camera", "watch"};
        return Map.of(
                "keyword", (Object) keywords[ThreadLocalRandom.current().nextInt(keywords.length)]
        );
    }).iterator();

    // Chains
    private final ChainBuilder listProducts = exec(
            http("List Products")
                    .get("/api/v1/products")
                    .queryParam("page", "0")
                    .queryParam("size", "20")
                    .check(status().is(200))
                    .check(jsonPath("$.data.content").exists())
    );

    private final ChainBuilder searchProducts = exec(
            feed(searchFeeder),
            http("Search Products")
                    .get("/api/v1/products/search")
                    .queryParam("keyword", "#{keyword}")
                    .queryParam("page", "0")
                    .queryParam("size", "10")
                    .check(status().is(200))
    );

    private final ChainBuilder listCategories = exec(
            http("List Categories")
                    .get("/api/v1/categories")
                    .check(status().is(200))
    );

    private final ChainBuilder createProduct = exec(
            feed(productFeeder),
            http("Create Product")
                    .post("/api/v1/products")
                    .body(StringBody("""
                            {
                                "name": "#{productName}",
                                "sku": "#{sku}",
                                "description": "Load test product description",
                                "price": #{price},
                                "stockQuantity": #{quantity},
                                "categoryId": "#{categoryId}"
                            }
                            """))
                    .check(status().in(201, 400))
                    .check(jsonPath("$.data.id").optional().saveAs("productId"))
    );

    private final ChainBuilder getProductById = doIf(session -> session.contains("productId")).then(
            exec(
                    http("Get Product By ID")
                            .get("/api/v1/products/#{productId}")
                            .check(status().is(200))
            )
    );

    private final ChainBuilder browsingFlow = exec(
            listProducts,
            pause(Duration.ofMillis(500)),
            searchProducts,
            pause(Duration.ofMillis(300)),
            listCategories
    );

    // Scenarios
    private final ScenarioBuilder browsingScenario = scenario("Product Browsing")
            .repeat(3).on(
                    exec(browsingFlow)
                            .pause(Duration.ofSeconds(1))
            );

    private final ScenarioBuilder searchHeavyScenario = scenario("Search Heavy Load")
            .repeat(10).on(
                    exec(searchProducts)
                            .pause(Duration.ofMillis(200))
            );

    private final ScenarioBuilder productCreationScenario = scenario("Product Creation")
            .exec(createProduct)
            .pause(Duration.ofMillis(500))
            .exec(getProductById);

    // Simulation setup
    {
        setUp(
                browsingScenario.injectOpen(
                        rampUsers(USERS).during(Duration.ofSeconds(DURATION_SECONDS / 2))
                ),
                searchHeavyScenario.injectOpen(
                        constantUsersPerSec(5).during(Duration.ofSeconds(DURATION_SECONDS))
                ),
                productCreationScenario.injectOpen(
                        rampUsers(USERS / 4).during(Duration.ofSeconds(DURATION_SECONDS / 2))
                )
        ).protocols(httpProtocol)
                .assertions(
                        global().responseTime().percentile(99.0).lt(500),
                        global().successfulRequests().percent().gt(98.0),
                        forAll().responseTime().mean().lt(200)
                );
    }
}
