package com.ecommerce.security.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * Gateway Authentication Filter for Gateway-Trust mode.
 *
 * When oauth2.enabled=false, this filter creates an authenticated user from
 * headers set by the API Gateway. This allows @PreAuthorize annotations to work
 * because there's always an authenticated principal in the SecurityContext.
 *
 * Expected headers from API Gateway:
 * - X-User-Id: The authenticated user's ID
 * - X-User-Role: The user's role (e.g., ROLE_USER, ROLE_ADMIN)
 * - X-User-Email: (optional) The user's email
 *
 * If no headers are present, creates an anonymous authenticated user to allow
 * public endpoints that require basic authentication context.
 */
@Slf4j
public class GatewayAuthenticationFilter extends OncePerRequestFilter {

    private static final String HEADER_USER_ID = "X-User-Id";
    private static final String HEADER_USER_ROLE = "X-User-Role";
    private static final String HEADER_USER_EMAIL = "X-User-Email";
    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        // Skip if already authenticated
        if (SecurityContextHolder.getContext().getAuthentication() != null
                && SecurityContextHolder.getContext().getAuthentication().isAuthenticated()) {
            filterChain.doFilter(request, response);
            return;
        }

        String userId = request.getHeader(HEADER_USER_ID);
        String userRole = request.getHeader(HEADER_USER_ROLE);
        String authHeader = request.getHeader(AUTHORIZATION_HEADER);

        // Try to get user ID from Authorization header if not in X-User-Id
        if (!StringUtils.hasText(userId) && StringUtils.hasText(authHeader) && authHeader.startsWith(BEARER_PREFIX)) {
            // In Gateway-Trust mode, we trust any token - extract user info if possible
            // For now, use a default user ID
            userId = extractUserIdFromToken(authHeader.substring(BEARER_PREFIX.length()));
        }

        // No user ID found — skip authentication so @PreAuthorize returns 403
        if (!StringUtils.hasText(userId)) {
            log.debug("No X-User-Id header or JWT — skipping authentication for {}", request.getRequestURI());
            filterChain.doFilter(request, response);
            return;
        }

        List<SimpleGrantedAuthority> authorities = new ArrayList<>();
        if (StringUtils.hasText(userRole)) {
            // Support comma-separated roles
            String[] roles = userRole.split(",");
            for (String role : roles) {
                String trimmedRole = role.trim();
                if (!trimmedRole.startsWith("ROLE_")) {
                    trimmedRole = "ROLE_" + trimmedRole;
                }
                authorities.add(new SimpleGrantedAuthority(trimmedRole));
            }
        } else {
            // Default role
            authorities.add(new SimpleGrantedAuthority("ROLE_USER"));
        }

        UsernamePasswordAuthenticationToken authentication =
            new UsernamePasswordAuthenticationToken(userId, null, authorities);

        SecurityContextHolder.getContext().setAuthentication(authentication);

        // Store email as a request attribute (not in auth.details which can cause
        // serialization issues with Spring Security's observation filters)
        String userEmail = request.getHeader(HEADER_USER_EMAIL);
        if (StringUtils.hasText(userEmail)) {
            request.setAttribute("gateway.user.email", userEmail);
        }

        log.debug("Gateway-Trust mode: Authenticated user '{}' with roles {} for {}",
            userId, authorities, request.getRequestURI());

        filterChain.doFilter(request, response);
    }

    /**
     * Attempt to extract user ID from token.
     * In Gateway-Trust mode, we don't validate the token - just extract info if possible.
     */
    private String extractUserIdFromToken(String token) {
        try {
            // Simple JWT parsing - extract subject from payload
            // JWT format: header.payload.signature
            String[] parts = token.split("\\.");
            log.debug("JWT parts count: {}", parts.length);

            if (parts.length >= 2) {
                // Handle Base64 URL padding if needed
                String base64Payload = parts[1];
                // Add padding if necessary
                int paddingNeeded = (4 - base64Payload.length() % 4) % 4;
                base64Payload = base64Payload + "=".repeat(paddingNeeded);

                String payload = new String(java.util.Base64.getUrlDecoder().decode(base64Payload));
                log.debug("JWT payload decoded: {}", payload.length() > 200 ? payload.substring(0, 200) + "..." : payload);

                // Simple extraction - look for "sub" claim
                int subIndex = payload.indexOf("\"sub\"");
                if (subIndex >= 0) {
                    int colonIndex = payload.indexOf(":", subIndex);
                    int quoteStart = payload.indexOf("\"", colonIndex);
                    int quoteEnd = payload.indexOf("\"", quoteStart + 1);
                    if (quoteStart >= 0 && quoteEnd > quoteStart) {
                        String userId = payload.substring(quoteStart + 1, quoteEnd);
                        log.debug("Extracted user ID from JWT: {}", userId);
                        return userId;
                    }
                }
                log.warn("Could not find 'sub' claim in JWT payload");
            }
        } catch (Exception e) {
            log.warn("Could not extract user ID from token: {} - {}", e.getClass().getSimpleName(), e.getMessage());
        }
        return null;
    }

}
