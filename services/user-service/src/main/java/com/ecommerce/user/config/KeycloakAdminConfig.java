package com.ecommerce.user.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

/**
 * Configuration for Keycloak Admin REST API access.
 *
 * <p>Uses service account (client credentials) to authenticate with Keycloak
 * for user management operations (create, update, delete users).</p>
 *
 * @see <a href="https://www.keycloak.org/docs-api/latest/rest-api/index.html">Keycloak Admin REST API</a>
 */
@Configuration
@ConfigurationProperties(prefix = "keycloak.admin")
@Getter
@Setter
public class KeycloakAdminConfig {

    /**
     * Keycloak server base URL (e.g., http://localhost:8180).
     */
    private String serverUrl = "http://localhost:8180";

    /**
     * Keycloak realm name.
     */
    private String realm = "ecommerce";

    /**
     * Client ID with service account enabled (for client_credentials grant).
     */
    private String clientId = "api-gateway";

    /**
     * Client secret for authentication.
     */
    private String clientSecret = "api-gateway-secret";

    @Bean("keycloakRestClient")
    public RestClient keycloakRestClient() {
        return RestClient.builder()
                .baseUrl(serverUrl)
                .build();
    }
}
