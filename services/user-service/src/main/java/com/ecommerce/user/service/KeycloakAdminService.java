package com.ecommerce.user.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.user.config.KeycloakAdminConfig;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * Service for interacting with Keycloak Admin REST API.
 *
 * <p>Uses client_credentials grant (service account) to obtain admin access tokens,
 * then performs user management operations in Keycloak.</p>
 *
 * <p>Operations:</p>
 * <ul>
 *   <li>Create user (during registration)</li>
 *   <li>Delete user (during account deletion)</li>
 * </ul>
 *
 * @see <a href="https://www.keycloak.org/docs-api/latest/rest-api/index.html">Keycloak Admin REST API</a>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class KeycloakAdminService {

    private final KeycloakAdminConfig keycloakConfig;
    private final RestClient keycloakRestClient;
    private final ObjectMapper objectMapper;

    /**
     * Create a user in Keycloak with the given details.
     *
     * @param email     User's email
     * @param password  User's password (plain text — Keycloak will hash it)
     * @param firstName User's first name
     * @param lastName  User's last name
     * @return Keycloak user ID (UUID string)
     */
    public String createUser(String email, String password, String firstName, String lastName) {
        log.info("Creating user in Keycloak: {}", email);

        String adminToken = getServiceAccountToken();

        // Build Keycloak user representation
        Map<String, Object> userRepresentation = Map.of(
                "username", email,
                "email", email,
                "emailVerified", true,
                "enabled", true,
                "firstName", firstName != null ? firstName : "",
                "lastName", lastName != null ? lastName : "",
                "credentials", List.of(Map.of(
                        "type", "password",
                        "value", password,
                        "temporary", false
                ))
        );

        // POST /admin/realms/{realm}/users
        var response = keycloakRestClient.post()
                .uri("/admin/realms/{realm}/users", keycloakConfig.getRealm())
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .body(userRepresentation)
                .retrieve()
                .onStatus(status -> status.value() == 409, (req, res) -> {
                    throw new BusinessException(
                            "User already exists in Keycloak",
                            "KEYCLOAK_USER_EXISTS",
                            HttpStatus.CONFLICT
                    );
                })
                .onStatus(status -> status.is4xxClientError() || status.is5xxServerError(), (req, res) -> {
                    log.error("Keycloak user creation failed: {} {}", res.getStatusCode(), res.getStatusText());
                    throw new BusinessException(
                            "Failed to create user in identity provider",
                            "KEYCLOAK_ERROR",
                            HttpStatus.INTERNAL_SERVER_ERROR
                    );
                })
                .toBodilessEntity();

        // Extract user ID from Location header: .../users/{id}
        String location = response.getHeaders().getFirst("Location");
        if (location == null) {
            throw new BusinessException(
                    "Keycloak did not return user location",
                    "KEYCLOAK_ERROR",
                    HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        String keycloakUserId = location.substring(location.lastIndexOf('/') + 1);
        log.info("User created in Keycloak: id={}, email={}", keycloakUserId, email);

        return keycloakUserId;
    }

    /**
     * Delete a user from Keycloak.
     *
     * @param keycloakUserId Keycloak user ID
     */
    public void deleteUser(String keycloakUserId) {
        log.info("Deleting user from Keycloak: {}", keycloakUserId);

        String adminToken = getServiceAccountToken();

        keycloakRestClient.delete()
                .uri("/admin/realms/{realm}/users/{userId}", keycloakConfig.getRealm(), keycloakUserId)
                .header("Authorization", "Bearer " + adminToken)
                .retrieve()
                .onStatus(status -> status.is4xxClientError() || status.is5xxServerError(), (req, res) -> {
                    log.error("Keycloak user deletion failed: {} {}", res.getStatusCode(), res.getStatusText());
                })
                .toBodilessEntity();

        log.info("User deleted from Keycloak: {}", keycloakUserId);
    }

    /**
     * Obtain a service account access token using client_credentials grant.
     *
     * @return Access token string
     */
    private String getServiceAccountToken() {
        var formData = new LinkedMultiValueMap<String, String>();
        formData.add("grant_type", "client_credentials");
        formData.add("client_id", keycloakConfig.getClientId());
        formData.add("client_secret", keycloakConfig.getClientSecret());

        try {
            String responseBody = keycloakRestClient.post()
                    .uri("/realms/{realm}/protocol/openid-connect/token", keycloakConfig.getRealm())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(formData)
                    .retrieve()
                    .body(String.class);

            JsonNode json = objectMapper.readTree(responseBody);
            return json.get("access_token").asText();
        } catch (Exception e) {
            log.error("Failed to obtain Keycloak service account token: {}", e.getMessage());
            throw new BusinessException(
                    "Failed to authenticate with identity provider",
                    "KEYCLOAK_AUTH_ERROR",
                    HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }
}
