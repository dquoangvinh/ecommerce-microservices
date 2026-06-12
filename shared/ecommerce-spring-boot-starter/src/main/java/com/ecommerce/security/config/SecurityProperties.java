package com.ecommerce.security.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

/**
 * Security configuration properties.
 *
 * Registered via @EnableConfigurationProperties in SecurityAutoConfiguration.
 *
 * app:
 *   security:
 *     oauth2:
 *       enabled: true
 *       issuer-uri: http://localhost:8180/realms/ecommerce
 *       client-id: api-gateway
 *       principal-claim-name: preferred_username
 *     cors:
 *       allowed-origins:
 *         - http://localhost:3000
 *       allow-credentials: true
 *     public-endpoints:
 *       - /api/v1/auth/**
 *       - /api/v1/public/**
 */
@Data
@ConfigurationProperties(prefix = "app.security")
public class SecurityProperties {

    /**
     * OAuth2/Keycloak configuration.
     */
    private OAuth2 oauth2 = new OAuth2();

    /**
     * CORS configuration.
     */
    private Cors cors = new Cors();

    /**
     * List of public endpoints that don't require authentication (all HTTP methods).
     */
    private List<String> publicEndpoints = new ArrayList<>();

    /**
     * List of public endpoints that allow only GET requests without authentication.
     * Use this for read-only public data like product catalog, categories, etc.
     */
    private List<String> publicReadEndpoints = new ArrayList<>();

    @Data
    public static class OAuth2 {
        /**
         * Enable OAuth2 Resource Server mode.
         */
        private boolean enabled = true;

        /**
         * Keycloak issuer URI (realm URL).
         * Example: http://localhost:8180/realms/ecommerce
         */
        private String issuerUri;

        /**
         * JWKS URI for token validation (optional, discovered from issuer-uri if not set).
         */
        private String jwkSetUri;

        /**
         * Expected {@code iss} claim value to validate tokens against (the PUBLIC
         * issuer the token actually carries). Decoupled from {@link #issuerUri},
         * which may point to an internal address used only to fetch signing keys.
         * Defaults to the host-facing Keycloak issuer used by the frontend; the
         * frontend authenticates via http://localhost:8180 so issued tokens carry
         * this value, while resource servers in containers fetch keys via the
         * internal Docker hostname. Override per environment if needed.
         */
        private String acceptedIssuer = "http://localhost:8180/realms/ecommerce";

        /**
         * OAuth2 client ID (used for extracting client-specific roles).
         */
        private String clientId;

        /**
         * Expected audience in the JWT (optional).
         */
        private List<String> audiences = new ArrayList<>();

        /**
         * JWT claim to use as the principal name.
         */
        private String principalClaimName = "preferred_username";

        /**
         * Keycloak realm name.
         */
        private String realm = "ecommerce";
    }

    @Data
    public static class Cors {
        /**
         * Enable CORS handling in this service.
         * Default is false because CORS is handled at the API Gateway level.
         * Only set to true for services that need to be accessed directly (not via gateway).
         */
        private boolean enabled = false;

        /**
         * Allowed origins for CORS.
         */
        private List<String> allowedOrigins = List.of("http://localhost:3000");

        /**
         * Allowed HTTP methods.
         */
        private List<String> allowedMethods = List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");

        /**
         * Allowed headers.
         */
        private List<String> allowedHeaders = List.of("*");

        /**
         * Headers exposed to the client.
         */
        private List<String> exposedHeaders = List.of("Authorization", "X-Correlation-ID", "X-Request-ID");

        /**
         * Allow credentials (cookies, authorization headers).
         */
        private boolean allowCredentials = true;

        /**
         * Max age for preflight cache in seconds.
         */
        private long maxAge = 3600;
    }
}
