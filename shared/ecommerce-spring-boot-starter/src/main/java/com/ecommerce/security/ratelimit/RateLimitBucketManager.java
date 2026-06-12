package com.ecommerce.security.ratelimit;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.Refill;
import lombok.RequiredArgsConstructor;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Rate limiting bucket manager using Bucket4j token bucket algorithm.
 * Provides per-client/IP rate limit buckets.
 */
@RequiredArgsConstructor
public class RateLimitBucketManager {

    private final RateLimitProperties properties;
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    public Bucket resolveBucket(String key) {
        return buckets.computeIfAbsent(key, this::createBucket);
    }

    private Bucket createBucket(String key) {
        Bandwidth perSecond = Bandwidth.classic(
                properties.getRequestsPerSecond(),
                Refill.greedy(properties.getRequestsPerSecond(), Duration.ofSeconds(1))
        );
        Bandwidth perMinute = Bandwidth.classic(
                properties.getRequestsPerMinute(),
                Refill.greedy(properties.getRequestsPerMinute(), Duration.ofMinutes(1))
        );
        Bandwidth burst = Bandwidth.classic(
                properties.getBurstCapacity(),
                Refill.intervally(properties.getBurstCapacity(), Duration.ofSeconds(10))
        );
        return Bucket.builder()
                .addLimit(perSecond)
                .addLimit(perMinute)
                .addLimit(burst)
                .build();
    }

    public Bucket createAuthBucket() {
        Bandwidth perMinute = Bandwidth.classic(10, Refill.intervally(10, Duration.ofMinutes(1)));
        Bandwidth perHour = Bandwidth.classic(50, Refill.intervally(50, Duration.ofHours(1)));
        return Bucket.builder().addLimit(perMinute).addLimit(perHour).build();
    }

    public Bucket createApiBucket() {
        Bandwidth perSecond = Bandwidth.classic(50, Refill.greedy(50, Duration.ofSeconds(1)));
        Bandwidth perMinute = Bandwidth.classic(500, Refill.greedy(500, Duration.ofMinutes(1)));
        return Bucket.builder().addLimit(perSecond).addLimit(perMinute).build();
    }
}
