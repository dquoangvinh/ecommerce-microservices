package com.ecommerce.security.converter;

import com.ecommerce.security.config.SecurityProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Converts Keycloak JWT tokens to Spring Security Authentication tokens.
 *
 * This converter extracts roles from Keycloak's specific JWT structure:
 * - realm_access.roles: Realm-level roles
 * - resource_access.{client_id}.roles: Client-specific roles
 *
 * Roles are prefixed with "ROLE_" to follow Spring Security conventions.
 *
 * Example JWT claims from Keycloak:
 * {
 *   "realm_access": {
 *     "roles": ["ADMIN", "USER"]
 *   },
 *   "resource_access": {
 *     "api-gateway": {
 *       "roles": ["admin", "user"]
 *     }
 *   }
 * }
 */
@Slf4j
@RequiredArgsConstructor
public class KeycloakJwtAuthenticationConverter implements Converter<Jwt, AbstractAuthenticationToken> {

    private final SecurityProperties securityProperties;
    private final JwtGrantedAuthoritiesConverter defaultGrantedAuthoritiesConverter = new JwtGrantedAuthoritiesConverter();

    private static final String REALM_ACCESS_CLAIM = "realm_access";
    private static final String RESOURCE_ACCESS_CLAIM = "resource_access";
    private static final String ROLES_CLAIM = "roles";
    private static final String ROLE_PREFIX = "ROLE_";

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Collection<GrantedAuthority> authorities = Stream.concat(
                // Standard OAuth2 scopes (SCOPE_xxx)
                defaultGrantedAuthoritiesConverter.convert(jwt).stream(),
                // Keycloak roles (ROLE_xxx)
                extractKeycloakAuthorities(jwt).stream()
        ).collect(Collectors.toSet());

        String principalClaimName = securityProperties.getOauth2().getPrincipalClaimName();
        String principal = jwt.getClaimAsString(principalClaimName);
        if (principal == null) {
            principal = jwt.getSubject();
        }

        log.debug("Converted JWT for principal '{}' with authorities: {}", principal, authorities);

        return new JwtAuthenticationToken(jwt, authorities, principal);
    }

    /**
     * Extracts authorities from Keycloak-specific JWT claims.
     */
    private Collection<GrantedAuthority> extractKeycloakAuthorities(Jwt jwt) {
        Set<GrantedAuthority> authorities = new HashSet<>();

        // Extract realm roles
        authorities.addAll(extractRealmRoles(jwt));

        // Extract resource/client roles
        String clientId = securityProperties.getOauth2().getClientId();
        if (clientId != null && !clientId.isEmpty()) {
            authorities.addAll(extractResourceRoles(jwt, clientId));
        }

        return authorities;
    }

    /**
     * Extracts realm-level roles from the JWT.
     * Location: realm_access.roles
     */
    @SuppressWarnings("unchecked")
    private Collection<GrantedAuthority> extractRealmRoles(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap(REALM_ACCESS_CLAIM);
        if (realmAccess == null || !realmAccess.containsKey(ROLES_CLAIM)) {
            return Collections.emptySet();
        }

        Collection<String> roles = (Collection<String>) realmAccess.get(ROLES_CLAIM);
        return roles.stream()
                .filter(Objects::nonNull)
                .map(role -> new SimpleGrantedAuthority(ROLE_PREFIX + role.toUpperCase()))
                .collect(Collectors.toSet());
    }

    /**
     * Extracts client-specific roles from the JWT.
     * Location: resource_access.{clientId}.roles
     */
    @SuppressWarnings("unchecked")
    private Collection<GrantedAuthority> extractResourceRoles(Jwt jwt, String clientId) {
        Map<String, Object> resourceAccess = jwt.getClaimAsMap(RESOURCE_ACCESS_CLAIM);
        if (resourceAccess == null || !resourceAccess.containsKey(clientId)) {
            return Collections.emptySet();
        }

        Map<String, Object> clientAccess = (Map<String, Object>) resourceAccess.get(clientId);
        if (clientAccess == null || !clientAccess.containsKey(ROLES_CLAIM)) {
            return Collections.emptySet();
        }

        Collection<String> roles = (Collection<String>) clientAccess.get(ROLES_CLAIM);
        return roles.stream()
                .filter(Objects::nonNull)
                .map(role -> new SimpleGrantedAuthority(ROLE_PREFIX + role.toUpperCase()))
                .collect(Collectors.toSet());
    }
}
