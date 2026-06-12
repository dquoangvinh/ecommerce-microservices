package com.ecommerce.gateway.filter;

import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.text.ParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Development-mode user header filter for the Gateway-Trust pattern.
 *
 * <p>Active only when {@code app.security.local-dev-mode=true}.</p>
 *
 * <p>Behaviour:</p>
 * <ul>
 *   <li><b>No Authorization header:</b> injects static dev user headers
 *       (configurable via {@code app.security.dev-user.*} properties).</li>
 *   <li><b>Bearer JWT present:</b> decodes the JWT payload (without
 *       cryptographic verification) to extract {@code sub}, {@code email},
 *       and role claims, then injects them as {@code X-User-*} headers.
 *       Signature verification is intentionally skipped because
 *       {@link com.ecommerce.gateway.config.LocalSecurityConfig} already
 *       permits all requests in dev mode &mdash; there is no security
 *       boundary to enforce.</li>
 * </ul>
 *
 * <p><b>Security note:</b> This filter must NEVER be active in production.
 * The {@code @ConditionalOnProperty} annotation ensures it only loads
 * with explicit opt-in ({@code app.security.local-dev-mode=true}).</p>
 *
 * @see AuthenticatedUserHeaderFilter for the production equivalent
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
@ConditionalOnProperty(name = "app.security.local-dev-mode", havingValue = "true")
public class DevUserHeaderFilter extends OncePerRequestFilter {

    private static final String HEADER_USER_ID = "X-User-Id";
    private static final String HEADER_USER_ROLE = "X-User-Role";
    private static final String HEADER_USER_EMAIL = "X-User-Email";

    @Value("${app.security.dev-user.id:00000000-0000-0000-0000-000000000000}")
    private String devUserId;

    @Value("${app.security.dev-user.email:admin@localhost}")
    private String devUserEmail;

    @Value("${app.security.dev-user.roles:ROLE_ADMIN,ROLE_USER}")
    private String devUserRoles;

    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String authHeader = request.getHeader(AUTHORIZATION_HEADER);

        if (authHeader != null && authHeader.startsWith(BEARER_PREFIX)) {
            // Real JWT present — decode payload (without signature verification)
            // to extract user identity for downstream services.
            forwardWithJwtIdentity(authHeader, request, response, filterChain);
            return;
        }

        // No token — inject static dev user headers
        log.debug("Dev mode: injecting static dev headers — userId={}, roles={}, email={} for {}",
                devUserId, devUserRoles, devUserEmail, request.getRequestURI());

        Map<String, String> headers = Map.of(
                HEADER_USER_ID, devUserId,
                HEADER_USER_EMAIL, devUserEmail,
                HEADER_USER_ROLE, devUserRoles
        );

        filterChain.doFilter(new UserHeaderRequestWrapper(request, headers), response);
    }

    /**
     * Parse the JWT token (without cryptographic verification) and inject
     * user identity headers extracted from the claims.
     */
    private void forwardWithJwtIdentity(String authHeader,
                                        HttpServletRequest request,
                                        HttpServletResponse response,
                                        FilterChain filterChain) throws ServletException, IOException {
        String token = authHeader.substring(BEARER_PREFIX.length());
        try {
            SignedJWT signedJWT = SignedJWT.parse(token);
            JWTClaimsSet claims = signedJWT.getJWTClaimsSet();

            Map<String, String> headers = new HashMap<>();

            // User ID from 'sub' claim
            String subject = claims.getSubject();
            if (subject != null) {
                headers.put(HEADER_USER_ID, subject);
            }

            // Email — try 'email' first, fall back to 'preferred_username'
            String email = claims.getStringClaim("email");
            if (email == null) {
                email = claims.getStringClaim("preferred_username");
            }
            if (email != null) {
                headers.put(HEADER_USER_EMAIL, email);
            }

            // Roles — try user-service format ('roles' array) then Keycloak format
            String roles = extractRoles(claims);
            if (roles != null && !roles.isEmpty()) {
                headers.put(HEADER_USER_ROLE, roles);
            }

            log.debug("Dev mode: extracted identity from JWT (unverified) — userId={}, email={}, roles={} for {}",
                    headers.get(HEADER_USER_ID),
                    headers.get(HEADER_USER_EMAIL),
                    headers.get(HEADER_USER_ROLE),
                    request.getRequestURI());

            filterChain.doFilter(new UserHeaderRequestWrapper(request, headers), response);

        } catch (ParseException e) {
            log.warn("Dev mode: failed to parse JWT, passing through without user headers for {}: {}",
                    request.getRequestURI(), e.getMessage());
            filterChain.doFilter(request, response);
        }
    }

    /**
     * Extract roles from JWT claims. Supports both user-service format
     * ({@code "roles": ["ROLE_USER"]}) and Keycloak format
     * ({@code "realm_access": {"roles": ["admin"]}}).
     */
    @SuppressWarnings("unchecked")
    private String extractRoles(JWTClaimsSet claims) {
        try {
            // user-service: top-level "roles" claim (List<String>)
            List<String> roles = claims.getStringListClaim("roles");
            if (roles != null && !roles.isEmpty()) {
                return roles.stream()
                        .map(r -> r.startsWith("ROLE_") ? r : "ROLE_" + r.toUpperCase())
                        .collect(Collectors.joining(","));
            }

            // Keycloak: "realm_access.roles"
            Object realmAccess = claims.getClaim("realm_access");
            if (realmAccess instanceof Map<?, ?> ra) {
                Object realmRoles = ra.get("roles");
                if (realmRoles instanceof List<?> rl) {
                    return rl.stream()
                            .map(Object::toString)
                            .map(r -> r.startsWith("ROLE_") ? r : "ROLE_" + r.toUpperCase())
                            .collect(Collectors.joining(","));
                }
            }
        } catch (ParseException e) {
            log.debug("Dev mode: failed to extract roles from JWT: {}", e.getMessage());
        }

        return null;
    }
}
