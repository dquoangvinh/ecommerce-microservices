package com.ecommerce.user.repository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Redis-based repository for password reset tokens.
 *
 * Key Structure:
 * - password_reset:{token} -> userId (for token lookup)
 *
 * Tokens are single-use and expire after 1 hour.
 */
@Slf4j
@Repository
@RequiredArgsConstructor
public class PasswordResetTokenRepository {

    private static final String TOKEN_PREFIX = "password_reset:";

    private final RedisTemplate<String, String> redisTemplate;

    /**
     * Store a password reset token.
     *
     * @param token The unique reset token
     * @param userId The user's UUID
     * @param ttlMillis Token TTL in milliseconds
     */
    public void saveToken(String token, UUID userId, long ttlMillis) {
        String key = TOKEN_PREFIX + token;

        try {
            redisTemplate.opsForValue().set(key, userId.toString(), ttlMillis, TimeUnit.MILLISECONDS);
            log.debug("Stored password reset token for user: {}", userId);
        } catch (Exception e) {
            log.error("Failed to store password reset token: {}", e.getMessage());
            throw new RuntimeException("Failed to store password reset token", e);
        }
    }

    /**
     * Find user ID by reset token.
     *
     * @param token The reset token
     * @return Optional containing user UUID if token exists
     */
    public Optional<UUID> findUserIdByToken(String token) {
        String key = TOKEN_PREFIX + token;

        try {
            String userId = redisTemplate.opsForValue().get(key);
            if (userId != null) {
                return Optional.of(UUID.fromString(userId));
            }
            return Optional.empty();
        } catch (Exception e) {
            log.error("Failed to find password reset token: {}", e.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Delete a password reset token (after use or revocation).
     *
     * @param token The reset token
     */
    public void deleteToken(String token) {
        String key = TOKEN_PREFIX + token;

        try {
            redisTemplate.delete(key);
            log.debug("Deleted password reset token");
        } catch (Exception e) {
            log.error("Failed to delete password reset token: {}", e.getMessage());
        }
    }

    /**
     * Check if a token exists.
     *
     * @param token The reset token
     * @return true if token exists
     */
    public boolean existsByToken(String token) {
        String key = TOKEN_PREFIX + token;
        Boolean exists = redisTemplate.hasKey(key);
        return Boolean.TRUE.equals(exists);
    }

}
