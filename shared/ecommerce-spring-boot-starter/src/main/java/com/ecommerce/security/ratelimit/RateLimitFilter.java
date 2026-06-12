package com.ecommerce.security.ratelimit;

import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

/**
 * Rate limiting filter using token bucket algorithm.
 * Registered via FilterRegistrationBean in SecurityAutoConfiguration.
 */
@Slf4j
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitBucketManager bucketManager;
    private final RateLimitProperties properties;

    private static final String RATE_LIMIT_REMAINING = "X-Rate-Limit-Remaining";
    private static final String RATE_LIMIT_RETRY_AFTER = "X-Rate-Limit-Retry-After-Seconds";
    private static final String RATE_LIMIT_LIMIT = "X-Rate-Limit-Limit";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        if (isHealthCheckEndpoint(request.getRequestURI())) {
            filterChain.doFilter(request, response);
            return;
        }

        String clientKey = resolveClientKey(request);
        Bucket bucket = resolveBucket(request, clientKey);

        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);

        if (probe.isConsumed()) {
            response.setHeader(RATE_LIMIT_REMAINING, String.valueOf(probe.getRemainingTokens()));
            response.setHeader(RATE_LIMIT_LIMIT, String.valueOf(properties.getRequestsPerSecond()));
            filterChain.doFilter(request, response);
        } else {
            long waitForRefill = TimeUnit.NANOSECONDS.toSeconds(probe.getNanosToWaitForRefill());
            log.warn("Rate limit exceeded for client: {} on endpoint: {}",
                    clientKey, request.getRequestURI());

            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setHeader(RATE_LIMIT_RETRY_AFTER, String.valueOf(waitForRefill));
            response.setHeader(RATE_LIMIT_REMAINING, "0");

            response.getWriter().write(String.format("""
                    {
                        "success": false,
                        "error": "TOO_MANY_REQUESTS",
                        "message": "Rate limit exceeded. Please retry after %d seconds.",
                        "retryAfterSeconds": %d
                    }
                    """, waitForRefill, waitForRefill));
        }
    }

    private String resolveClientKey(HttpServletRequest request) {
        String clientIp = request.getHeader("X-Forwarded-For");
        if (clientIp == null || clientIp.isEmpty()) {
            clientIp = request.getHeader("X-Real-IP");
        }
        if (clientIp == null || clientIp.isEmpty()) {
            clientIp = request.getRemoteAddr();
        }
        if (clientIp != null && clientIp.contains(",")) {
            clientIp = clientIp.split(",")[0].trim();
        }
        String userId = request.getUserPrincipal() != null ?
                request.getUserPrincipal().getName() : "anonymous";
        return clientIp + ":" + userId;
    }

    private Bucket resolveBucket(HttpServletRequest request, String clientKey) {
        if (isAuthEndpoint(request.getRequestURI())) {
            return bucketManager.createAuthBucket();
        }
        return bucketManager.resolveBucket(clientKey);
    }

    private boolean isAuthEndpoint(String uri) {
        return uri.contains("/auth/login") ||
               uri.contains("/auth/password");
    }

    private boolean isHealthCheckEndpoint(String uri) {
        return uri.contains("/actuator/health") ||
               uri.contains("/actuator/ready") ||
               uri.contains("/actuator/live");
    }
}
