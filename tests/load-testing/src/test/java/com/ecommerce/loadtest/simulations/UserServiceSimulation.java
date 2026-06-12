package com.ecommerce.loadtest.simulations;

import io.gatling.javaapi.core.ChainBuilder;
import io.gatling.javaapi.core.ScenarioBuilder;
import io.gatling.javaapi.core.Simulation;
import io.gatling.javaapi.http.HttpProtocolBuilder;

import java.time.Duration;
import java.util.UUID;

import static io.gatling.javaapi.core.CoreDsl.*;
import static io.gatling.javaapi.http.HttpDsl.*;

/**
 * Gatling load test simulation for User Service.
 * Tests user registration, login, and profile operations.
 */
public class UserServiceSimulation extends Simulation {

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
    private final Iterator<Map<String, Object>> userFeeder = Stream.generate(() -> {
        String uniqueId = UUID.randomUUID().toString().substring(0, 8);
        return Map.of(
                "username", (Object) ("user_" + uniqueId),
                "email", "user_" + uniqueId + "@loadtest.com",
                "password", "LoadTest123!",
                "firstName", "Load",
                "lastName", "Test"
        );
    }).iterator();

    // Chains
    private final ChainBuilder createUser = exec(
            feed(userFeeder),
            http("Create User")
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
                    .check(status().is(201))
                    .check(jsonPath("$.data.id").saveAs("userId"))
    );

    private final ChainBuilder getUserById = exec(
            http("Get User By ID")
                    .get("/api/v1/users/#{userId}")
                    .check(status().is(200))
                    .check(jsonPath("$.data.username").is("#{username}"))
    );

    private final ChainBuilder getUserByUsername = exec(
            http("Get User By Username")
                    .get("/api/v1/users/username/#{username}")
                    .check(status().is(200))
                    .check(jsonPath("$.data.email").is("#{email}"))
    );

    private final ChainBuilder updateUser = exec(
            http("Update User")
                    .put("/api/v1/users/#{userId}")
                    .body(StringBody("""
                            {
                                "firstName": "Updated",
                                "lastName": "User"
                            }
                            """))
                    .check(status().is(200))
    );

    private final ChainBuilder searchUsers = exec(
            http("Search Users")
                    .get("/api/v1/users/search")
                    .queryParam("keyword", "load")
                    .queryParam("page", "0")
                    .queryParam("size", "10")
                    .check(status().is(200))
    );

    // Scenarios
    private final ScenarioBuilder userCreationScenario = scenario("User Creation Flow")
            .exec(createUser)
            .pause(Duration.ofMillis(500))
            .exec(getUserById)
            .pause(Duration.ofMillis(300))
            .exec(getUserByUsername);

    private final ScenarioBuilder userUpdateScenario = scenario("User Update Flow")
            .exec(createUser)
            .pause(Duration.ofMillis(500))
            .exec(updateUser)
            .pause(Duration.ofMillis(300))
            .exec(getUserById);

    private final ScenarioBuilder userSearchScenario = scenario("User Search Flow")
            .repeat(5).on(
                    exec(searchUsers)
                            .pause(Duration.ofMillis(200))
            );

    // Simulation setup
    {
        setUp(
                userCreationScenario.injectOpen(
                        rampUsers(USERS).during(Duration.ofSeconds(DURATION_SECONDS / 3))
                ),
                userUpdateScenario.injectOpen(
                        rampUsers(USERS / 2).during(Duration.ofSeconds(DURATION_SECONDS / 3))
                ),
                userSearchScenario.injectOpen(
                        constantUsersPerSec(2).during(Duration.ofSeconds(DURATION_SECONDS))
                )
        ).protocols(httpProtocol)
                .assertions(
                        global().responseTime().percentile(99.0).lt(500),
                        global().successfulRequests().percent().gt(99.0)
                );
    }
}
