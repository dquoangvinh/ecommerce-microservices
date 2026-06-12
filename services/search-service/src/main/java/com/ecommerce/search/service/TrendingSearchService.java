package com.ecommerce.search.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.Set;

/**
 * Trending search queries backed by a Redis sorted set.
 *
 * <p>Uses {@code ZINCRBY} to count query frequency and {@code ZREVRANGE} to retrieve
 * the top-N queries. The key has a 7-day TTL so the trending list naturally decays.
 *
 * <p>Industry pattern: Shopee "Hot Searches", Taobao 热搜榜, Coupang 실시간 인기.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TrendingSearchService {

    private static final String TRENDING_KEY = "search:trending:queries";
    private static final Duration TTL = Duration.ofDays(7);
    private static final int MAX_QUERY_LENGTH = 100;

    private final StringRedisTemplate redisTemplate;

    /**
     * Track a search query (fire-and-forget). Increments the score for the
     * normalized query and refreshes the TTL.
     */
    public void track(String query) {
        if (query == null) return;
        String normalized = normalize(query);
        if (normalized.isEmpty() || normalized.length() > MAX_QUERY_LENGTH) return;

        try {
            redisTemplate.opsForZSet().incrementScore(TRENDING_KEY, normalized, 1);
            redisTemplate.expire(TRENDING_KEY, TTL);
        } catch (Exception e) {
            // Trending tracking is non-critical — never break the search request
            log.debug("Failed to track trending query '{}': {}", normalized, e.getMessage());
        }
    }

    /**
     * Return the top-N trending queries ordered by frequency (highest first).
     */
    public List<String> getTopTrending(int limit) {
        try {
            Set<ZSetOperations.TypedTuple<String>> tuples =
                    redisTemplate.opsForZSet().reverseRangeWithScores(TRENDING_KEY, 0, limit - 1);
            if (tuples == null || tuples.isEmpty()) return List.of();
            return tuples.stream()
                    .map(ZSetOperations.TypedTuple::getValue)
                    .filter(v -> v != null && !v.isBlank())
                    .toList();
        } catch (Exception e) {
            log.debug("Failed to read trending queries: {}", e.getMessage());
            return List.of();
        }
    }

    private static String normalize(String query) {
        return query.trim().toLowerCase().replaceAll("\\s+", " ");
    }
}
