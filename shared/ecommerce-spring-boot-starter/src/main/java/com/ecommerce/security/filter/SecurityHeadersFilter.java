package com.ecommerce.security.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Filter to add security headers to all responses.
 * Implements OWASP security best practices.
 * Registered via FilterRegistrationBean in SecurityAutoConfiguration.
 */
public class SecurityHeadersFilter extends OncePerRequestFilter {

    /**
     * HSTS is only valid when the service is actually served over HTTPS. Sending
     * it over plain HTTP (e.g. local Docker on localhost:8080) pins browsers to
     * HTTPS for a year and makes the site unreachable until users clear
     * chrome://net-internals/#hsts. Gated by env so prod enables, local doesn't.
     */
    @Value("${app.security.headers.hsts-enabled:false}")
    private boolean hstsEnabled;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        // Prevent MIME type sniffing
        response.setHeader("X-Content-Type-Options", "nosniff");

        // Prevent clickjacking
        response.setHeader("X-Frame-Options", "DENY");

        // XSS Protection (legacy, but still useful for older browsers)
        response.setHeader("X-XSS-Protection", "1; mode=block");

        // Strict Transport Security (HSTS) — only when the service runs on HTTPS.
        if (hstsEnabled) {
            response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
        }

        // Content Security Policy. `connect-src` restricted to 'self' only —
        // forcing 'https:' breaks plain-HTTP localhost the same way HSTS does.
        // For production HTTPS add https: via env-specific override.
        response.setHeader("Content-Security-Policy",
                "default-src 'self'; " +
                "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
                "style-src 'self' 'unsafe-inline'; " +
                "img-src 'self' data: https:; " +
                "font-src 'self' data:; " +
                "connect-src 'self'; " +
                "frame-ancestors 'none'; " +
                "form-action 'self'; " +
                "base-uri 'self'");

        // Referrer Policy
        response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

        // Permissions Policy (formerly Feature Policy)
        response.setHeader("Permissions-Policy",
                "accelerometer=(), " +
                "camera=(), " +
                "geolocation=(), " +
                "gyroscope=(), " +
                "magnetometer=(), " +
                "microphone=(), " +
                "payment=(), " +
                "usb=()");

        // Cache Control for sensitive data
        if (isSensitiveEndpoint(request.getRequestURI())) {
            response.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
            response.setHeader("Pragma", "no-cache");
            response.setHeader("Expires", "0");
        }

        filterChain.doFilter(request, response);
    }

    private boolean isSensitiveEndpoint(String uri) {
        return uri.contains("/api/v1/users") ||
               uri.contains("/api/v1/auth") ||
               uri.contains("/api/v1/orders") ||
               uri.contains("/api/v1/payments") ||
               uri.contains("/api/v1/profile");
    }
}
