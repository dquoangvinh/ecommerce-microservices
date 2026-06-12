package com.ecommerce.user.service;

import com.ecommerce.user.model.entity.LoginAudit;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.LoginAuditRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;

/**
 * Service for managing login audit trail.
 *
 * Provides asynchronous logging to avoid impacting authentication performance.
 * Includes retention policy to automatically purge old records.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LoginAuditService {

    private final LoginAuditRepository auditRepository;

    // Retention period in days
    private static final int RETENTION_DAYS = 90;

    // Threshold for suspicious IP detection
    private static final long SUSPICIOUS_THRESHOLD = 10;

    /**
     * Log a successful login event.
     */
    @Async
    @Transactional
    public void logLoginSuccess(User user, String ipAddress, String userAgent) {
        try {
            LoginAudit audit = LoginAudit.loginSuccess(user, ipAddress, userAgent);
            auditRepository.save(audit);
            log.debug("Logged successful login for user: {}", user.getUsername());
        } catch (Exception e) {
            log.error("Failed to log login success for user {}: {}",
                    user.getUsername(), e.getMessage());
        }
    }

    /**
     * Log a failed login attempt.
     */
    @Async
    @Transactional
    public void logLoginFailed(String usernameOrEmail, String ipAddress,
                               String userAgent, String reason) {
        try {
            LoginAudit audit = LoginAudit.loginFailed(usernameOrEmail, ipAddress, userAgent, reason);
            auditRepository.save(audit);
            log.debug("Logged failed login for: {}", usernameOrEmail);
        } catch (Exception e) {
            log.error("Failed to log login failure for {}: {}",
                    usernameOrEmail, e.getMessage());
        }
    }

    /**
     * Log an account lockout event.
     */
    @Async
    @Transactional
    public void logAccountLocked(User user, String ipAddress, String userAgent, int failedAttempts) {
        try {
            LoginAudit audit = LoginAudit.accountLocked(user, ipAddress, userAgent, failedAttempts);
            auditRepository.save(audit);
            log.info("Logged account lockout for user: {}", user.getUsername());
        } catch (Exception e) {
            log.error("Failed to log account lockout for user {}: {}",
                    user.getUsername(), e.getMessage());
        }
    }

    /**
     * Log an account unlock event.
     */
    @Async
    @Transactional
    public void logAccountUnlocked(User user, String ipAddress, String userAgent, String unlockedBy) {
        try {
            LoginAudit audit = LoginAudit.builder()
                    .user(user)
                    .username(user.getUsername())
                    .email(user.getEmail())
                    .eventType(LoginAudit.EventType.ACCOUNT_UNLOCKED)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .success(true)
                    .metadata(Map.of("unlockedBy", unlockedBy))
                    .build();
            auditRepository.save(audit);
            log.info("Logged account unlock for user: {}", user.getUsername());
        } catch (Exception e) {
            log.error("Failed to log account unlock for user {}: {}",
                    user.getUsername(), e.getMessage());
        }
    }

    /**
     * Log a logout event.
     */
    @Async
    @Transactional
    public void logLogout(User user, String ipAddress, String userAgent) {
        try {
            LoginAudit audit = LoginAudit.builder()
                    .user(user)
                    .username(user.getUsername())
                    .email(user.getEmail())
                    .eventType(LoginAudit.EventType.LOGOUT)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .success(true)
                    .build();
            auditRepository.save(audit);
            log.debug("Logged logout for user: {}", user.getUsername());
        } catch (Exception e) {
            log.error("Failed to log logout for user {}: {}", user.getUsername(), e.getMessage());
        }
    }

    /**
     * Log a password reset request.
     */
    @Async
    @Transactional
    public void logPasswordResetRequest(String email, String ipAddress, String userAgent, boolean success) {
        try {
            LoginAudit audit = LoginAudit.builder()
                    .email(email)
                    .eventType(LoginAudit.EventType.PASSWORD_RESET_REQUEST)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .success(success)
                    .build();
            auditRepository.save(audit);
            log.debug("Logged password reset request for: {}", email);
        } catch (Exception e) {
            log.error("Failed to log password reset request for {}: {}", email, e.getMessage());
        }
    }

    /**
     * Log a successful password reset.
     */
    @Async
    @Transactional
    public void logPasswordResetSuccess(User user, String ipAddress, String userAgent) {
        try {
            LoginAudit audit = LoginAudit.builder()
                    .user(user)
                    .username(user.getUsername())
                    .email(user.getEmail())
                    .eventType(LoginAudit.EventType.PASSWORD_RESET_SUCCESS)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .success(true)
                    .build();
            auditRepository.save(audit);
            log.info("Logged password reset success for user: {}", user.getUsername());
        } catch (Exception e) {
            log.error("Failed to log password reset for user {}: {}", user.getUsername(), e.getMessage());
        }
    }

    /**
     * Log a generic audit event.
     */
    @Async
    @Transactional
    public void logEvent(User user, LoginAudit.EventType eventType,
                         String ipAddress, String userAgent,
                         boolean success, String failureReason,
                         Map<String, Object> metadata) {
        try {
            LoginAudit audit = LoginAudit.builder()
                    .user(user)
                    .username(user != null ? user.getUsername() : null)
                    .email(user != null ? user.getEmail() : null)
                    .eventType(eventType)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .success(success)
                    .failureReason(failureReason)
                    .metadata(metadata)
                    .build();
            auditRepository.save(audit);
            log.debug("Logged event {} for user: {}", eventType,
                    user != null ? user.getUsername() : "N/A");
        } catch (Exception e) {
            log.error("Failed to log event {}: {}", eventType, e.getMessage());
        }
    }

    /**
     * Get audit log for a specific user.
     */
    @Transactional(readOnly = true)
    public Page<LoginAudit> getAuditLogForUser(UUID userId, Pageable pageable) {
        return auditRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
    }

    /**
     * Search audit logs with multiple criteria.
     */
    @Transactional(readOnly = true)
    public Page<LoginAudit> searchAuditLogs(UUID userId, LoginAudit.EventType eventType,
                                             Boolean success, String ipAddress,
                                             Instant startTime, Instant endTime,
                                             Pageable pageable) {
        return auditRepository.searchAuditLogs(
                userId, eventType, success, ipAddress, startTime, endTime, pageable);
    }

    /**
     * Count failed login attempts from an IP in the last hour.
     * Used for rate limiting and detecting brute force attacks.
     */
    @Transactional(readOnly = true)
    public long countRecentFailedLoginsFromIp(String ipAddress) {
        Instant oneHourAgo = Instant.now().minus(1, ChronoUnit.HOURS);
        return auditRepository.countFailedLoginsByIpSince(ipAddress, oneHourAgo);
    }

    /**
     * Check if an IP is suspicious (many failed logins).
     */
    @Transactional(readOnly = true)
    public boolean isSuspiciousIp(String ipAddress) {
        long failedAttempts = countRecentFailedLoginsFromIp(ipAddress);
        return failedAttempts >= SUSPICIOUS_THRESHOLD;
    }

    /**
     * Scheduled task to clean up old audit records.
     * Runs daily at 3:00 AM.
     */
    @Scheduled(cron = "0 0 3 * * ?")
    @Transactional
    public void cleanupOldAuditLogs() {
        Instant cutoffDate = Instant.now().minus(RETENTION_DAYS, ChronoUnit.DAYS);
        int deletedCount = auditRepository.deleteOlderThan(cutoffDate);
        log.info("Cleaned up {} audit records older than {} days", deletedCount, RETENTION_DAYS);
    }

}
