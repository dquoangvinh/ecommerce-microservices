package com.ecommerce.gateway.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Production user header filter for the Gateway-Trust pattern.
 *
 * <p>Reads the authenticated user from the {@link SecurityContextHolder} — populated
 * by Spring Security's OAuth2 Resource Server after JWT validation — and injects
 * user identity headers for downstream microservices.</p>
 *
 * <p>Headers injected:</p>
 * <ul>
 *   <li>{@code X-User-Id} — User's {@code sub} claim from JWT (Keycloak user ID)</li>
 *   <li>{@code X-User-Role} — Comma-separated authorities (mapped by
 *       {@link com.ecommerce.gateway.config.SecurityConfig#keycloakJwtAuthenticationConverter()})</li>
 *   <li>{@code X-User-Email} — {@code email} or {@code preferred_username} claim</li>
 * </ul>
 *
 * <p>This filter is registered inside the
 * {@link com.ecommerce.gateway.config.SecurityConfig SecurityFilterChain}
 * (before {@code AuthorizationFilter}) to guarantee it runs after JWT authentication
 * has populated the {@code SecurityContext}.</p>
 *
 * <p>For unauthenticated requests (public endpoints), the filter passes through
 * without injecting headers — downstream services handle anonymous access
 * via their own security configuration.</p>
 *
 * @see DevUserHeaderFilter for the local development equivalent
 */
@Slf4j
public class AuthenticatedUserHeaderFilter extends OncePerRequestFilter {

    private static final String HEADER_USER_ID = "X-User-Id";
    private static final String HEADER_USER_ROLE = "X-User-Role";
    private static final String HEADER_USER_EMAIL = "X-User-Email";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication instanceof JwtAuthenticationToken jwtAuth) {
            Jwt jwt = jwtAuth.getToken();
            Map<String, String> headers = new HashMap<>();

            // User ID from 'sub' claim
            String subject = jwt.getSubject();
            if (subject != null) {
                headers.put(HEADER_USER_ID, subject);
            }

            // Email — try 'email' first, fall back to 'preferred_username'
            String email = jwt.getClaimAsString("email");
            if (email == null) {
                email = jwt.getClaimAsString("preferred_username");
            }
            if (email != null) {
                headers.put(HEADER_USER_EMAIL, email);
            }

            // Roles from Spring Security authorities
            // (already mapped by keycloakJwtAuthenticationConverter in SecurityConfig)
            String roles = jwtAuth.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .collect(Collectors.joining(","));
            if (!roles.isEmpty()) {
                headers.put(HEADER_USER_ROLE, roles);
            }

            log.debug("Production mode: forwarding user headers — userId={}, roles={}, email={} for {}",
                    headers.get(HEADER_USER_ID),
                    headers.get(HEADER_USER_ROLE),
                    headers.get(HEADER_USER_EMAIL),
                    request.getRequestURI());

            filterChain.doFilter(new UserHeaderRequestWrapper(request, headers), response);
        } else {
            // Unauthenticated request (public endpoint) — pass through without headers
            filterChain.doFilter(request, response);
        }
    }
}
