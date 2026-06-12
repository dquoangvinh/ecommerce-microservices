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
 * Gatling load test simulation for full E2E checkout flow.
 * Simulates real user behavior: browse -> add to cart -> checkout.
 */
public class CheckoutFlowSimulation extends Simulation {

    // Configuration
    private static final String BASE_URL = System.getProperty("gatling.baseUrl", "http://localhost:8080");
    private static final int USERS = Integer.getInteger("gatling.users", 10);
    private static final int DURATION_SECONDS = Integer.getInteger("gatling.duration", 60);

    // HTTP Protocol
    private final HttpProtocolBuilder httpProtocol = http
            .baseUrl(BASE_URL)
            .acceptHeader("application/json")
            .contentTypeHeader("application/json")
            .userAgentHeader("Gatling Load Test - E2E");

    // Feeders
    private final Iterator<Map<String, Object>> userFeeder = Stream.generate(() -> {
        String uniqueId = UUID.randomUUID().toString().substring(0, 8);
        return Map.of(
                "username", (Object) ("checkout_user_" + uniqueId),
                "email", "checkout_" + uniqueId + "@loadtest.com",
                "password", "LoadTest123!",
                "firstName", "Checkout",
                "lastName", "User"
        );
    }).iterator();

    private final Iterator<Map<String, Object>> addressFeeder = Stream.generate(() -> {
        int streetNumber = ThreadLocalRandom.current().nextInt(1, 9999);
        String[] streets = {"Main St", "Oak Ave", "Park Blvd", "First St"};
        String[] cities = {"New York", "Los Angeles", "Chicago", "Houston"};
        return Map.of(
                "street", (Object) (streetNumber + " " + streets[ThreadLocalRandom.current().nextInt(streets.length)]),
                "city", cities[ThreadLocalRandom.current().nextInt(cities.length)],
                "state", "CA",
                "zipCode", String.format("%05d", ThreadLocalRandom.current().nextInt(10000, 99999)),
                "country", "USA"
        );
    }).iterator();

    // Authentication chain
    private final ChainBuilder registerAndLogin = exec(
            feed(userFeeder),
            http("Register User")
                    .post("/api/v1/users")
                    .body(StringBody("""
                            {
                                "username": "#{username}",
                                "email": "#{email}",
                                "password": "#{password}",
                                "firstName": "#{firstName}",
                                "lastName": "#{lastName}"
                            }
                            """))
                    .check(status().in(201, 409))
                    .check(jsonPath("$.data.id").optional().saveAs("userId"))
    ).pause(Duration.ofMillis(500));

    // Browse products chain
    private final ChainBuilder browseProducts = exec(
            http("List Products")
                    .get("/api/v1/products")
                    .queryParam("page", "0")
                    .queryParam("size", "20")
                    .check(status().is(200))
                    .check(jsonPath("$.data.content[0].id").optional().saveAs("productId1"))
                    .check(jsonPath("$.data.content[1].id").optional().saveAs("productId2"))
    ).pause(Duration.ofSeconds(1), Duration.ofSeconds(3));

    // View product detail
    private final ChainBuilder viewProductDetail = doIf(session -> session.contains("productId1")).then(
            exec(
                    http("View Product Detail")
                            .get("/api/v1/products/#{productId1}")
                            .check(status().is(200))
            ).pause(Duration.ofSeconds(1), Duration.ofSeconds(2))
    );

    // Add to cart
    private final ChainBuilder addToCart = doIf(session -> session.contains("userId") && session.contains("productId1")).then(
            exec(
                    http("Add First Item to Cart")
                            .post("/api/v1/cart/items")
                            .body(StringBody("""
                                    {
                                        "productId": "#{productId1}",
                                        "quantity": 1
                                    }
                                    """))
                            .check(status().in(200, 201))
            ).pause(Duration.ofMillis(500))
    ).doIf(session -> session.contains("productId2")).then(
            exec(
                    http("Add Second Item to Cart")
                            .post("/api/v1/cart/items")
                            .body(StringBody("""
                                    {
                                        "productId": "#{productId2}",
                                        "quantity": 2
                                    }
                                    """))
                            .check(status().in(200, 201))
            )
    );

    // View cart
    private final ChainBuilder viewCart = doIf(session -> session.contains("userId")).then(
            exec(
                    http("View Cart")
                            .get("/api/v1/cart")
                            .check(status().is(200))
            ).pause(Duration.ofSeconds(1))
    );

    // Checkout
    private final ChainBuilder checkout = doIf(session -> session.contains("userId")).then(
            exec(
                    feed(addressFeeder),
                    http("Create Order")
                            .post("/api/v1/orders")
                            .body(StringBody("""
                                    {
                                        "shippingAddress": {
                                            "street": "#{street}",
                                            "city": "#{city}",
                                            "state": "#{state}",
                                            "zipCode": "#{zipCode}",
                                            "country": "#{country}"
                                        },
                                        "paymentMethod": "CREDIT_CARD"
                                    }
                                    """))
                            .check(status().in(200, 201, 400))
                            .check(jsonPath("$.data.id").optional().saveAs("orderId"))
            ).pause(Duration.ofSeconds(1))
    );

    // View order
    private final ChainBuilder viewOrder = doIf(session -> session.contains("orderId")).then(
            exec(
                    http("View Order")
                            .get("/api/v1/orders/#{orderId}")
                            .check(status().is(200))
            )
    );

    // Full checkout scenario
    private final ScenarioBuilder checkoutScenario = scenario("Full Checkout Flow")
            .exec(registerAndLogin)
            .exec(browseProducts)
            .exec(viewProductDetail)
            .exec(addToCart)
            .exec(viewCart)
            .exec(checkout)
            .exec(viewOrder);

    // Browse only scenario (window shoppers)
    private final ScenarioBuilder browseOnlyScenario = scenario("Browse Only")
            .repeat(5).on(
                    exec(browseProducts)
                            .exec(viewProductDetail)
                            .pause(Duration.ofSeconds(2), Duration.ofSeconds(5))
            );

    // Cart abandonment scenario
    private final ScenarioBuilder cartAbandonmentScenario = scenario("Cart Abandonment")
            .exec(registerAndLogin)
            .exec(browseProducts)
            .exec(addToCart)
            .exec(viewCart)
            // User abandons cart here
            .pause(Duration.ofSeconds(3));

    // Simulation setup
    {
        setUp(
                checkoutScenario.injectOpen(
                        rampUsers(USERS).during(Duration.ofSeconds(DURATION_SECONDS))
                ),
                browseOnlyScenario.injectOpen(
                        constantUsersPerSec(3).during(Duration.ofSeconds(DURATION_SECONDS))
                ),
                cartAbandonmentScenario.injectOpen(
                        rampUsers(USERS / 2).during(Duration.ofSeconds(DURATION_SECONDS / 2))
                )
        ).protocols(httpProtocol)
                .assertions(
                        global().responseTime().percentile(99.0).lt(1000),
                        global().successfulRequests().percent().gt(95.0),
                        details("Create Order").responseTime().percentile(95.0).lt(2000)
                );
    }
}
