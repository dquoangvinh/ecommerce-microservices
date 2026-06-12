package com.ecommerce.gateway.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.util.Objects;
import java.util.function.Function;

/**
 * Rate limiter configuration for Spring Cloud Gateway MVC.
 *
 * Uses synchronous Redis operations with Virtual Threads for
 * high-throughput rate limiting without blocking the main thread pool.
 *
 * Migrated from WebFlux KeyResolver (Mono-based) to synchronous
 * Function<HttpServletRequest, String> key resolvers.
 */
@Configuration
public class RateLimiterConfig {

    /**
     * Rate limiter configuration bean.
     * Can be used with Spring Cloud Gateway MVC's rateLimit() filter.
     */
    @Bean
    public RateLimiterProperties rateLimiterProperties() {
        return new RateLimiterProperties(10, 20, Duration.ofSeconds(1));
    }

    /**
     * Primary key resolver - extracts key from JWT token or falls back to IP.
     * Used to identify unique clients for rate limiting.
     */
    @Bean
    @Primary
    public Function<HttpServletRequest, String> userKeyResolver() {
        return request -> {
            // Try to get user from JWT token first
            String authHeader = request.getHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                // Extract user identifier from token (simplified - in production parse JWT)
                return authHeader.substring(7, Math.min(authHeader.length(), 50));
            }
            // Fallback to IP address
            String remoteAddr = request.getRemoteAddr();
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isEmpty()) {
                remoteAddr = forwarded.split(",")[0].trim();
            }
            return remoteAddr != null ? remoteAddr : "unknown";
        };
    }

    /**
     * IP-based key resolver for anonymous rate limiting.
     */
    @Bean
    public Function<HttpServletRequest, String> ipKeyResolver() {
        return request -> {
            String remoteAddr = request.getRemoteAddr();
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isEmpty()) {
                remoteAddr = forwarded.split(",")[0].trim();
            }
            return remoteAddr != null ? remoteAddr : "unknown";
        };
    }

    /**
     * Rate limiter properties holder.
     */
    public record RateLimiterProperties(
            int replenishRate,
            int burstCapacity,
            Duration period
    ) {}

}
