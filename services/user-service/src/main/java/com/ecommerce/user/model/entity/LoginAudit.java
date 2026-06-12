package com.ecommerce.user.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Entity for storing login and security audit events.
 *
 * Tracks all authentication-related events for security monitoring,
 * compliance, and incident investigation.
 */
@Entity
@Table(name = "login_audit")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "username", length = 50)
    private String username;

    @Column(name = "email", length = 100)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 50)
    private EventType eventType;

    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    @Column(name = "user_agent", columnDefinition = "TEXT")
    private String userAgent;

    @Column(name = "location", length = 100)
    private String location;

    @Column(name = "device_fingerprint", length = 255)
    private String deviceFingerprint;

    @Column(name = "success", nullable = false)
    private boolean success;

    @Column(name = "failure_reason", length = 255)
    private String failureReason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "metadata", columnDefinition = "jsonb")
    private Map<String, Object> metadata;

    @Column(name = "created_at", nullable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

    /**
     * Types of audit events.
     */
    public enum EventType {
        LOGIN_SUCCESS,
        LOGIN_FAILED,
        LOGOUT,
        PASSWORD_RESET_REQUEST,
        PASSWORD_RESET_SUCCESS,
        ACCOUNT_LOCKED,
        ACCOUNT_UNLOCKED,
        EMAIL_VERIFIED,
        TOKEN_REFRESH,
        LOGOUT_ALL_DEVICES,
        PASSWORD_CHANGED
    }

    /**
     * Get event time for travel calculations.
     */
    public Instant getEventTime() {
        return createdAt;
    }

    /**
     * Factory method for creating a successful login audit.
     */
    public static LoginAudit loginSuccess(User user, String ipAddress, String userAgent) {
        return LoginAudit.builder()
                .user(user)
                .username(user.getUsername())
                .email(user.getEmail())
                .eventType(EventType.LOGIN_SUCCESS)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .success(true)
                .build();
    }

    /**
     * Factory method for creating a failed login audit.
     */
    public static LoginAudit loginFailed(String usernameOrEmail, String ipAddress,
                                          String userAgent, String reason) {
        return LoginAudit.builder()
                .username(usernameOrEmail.contains("@") ? null : usernameOrEmail)
                .email(usernameOrEmail.contains("@") ? usernameOrEmail : null)
                .eventType(EventType.LOGIN_FAILED)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .success(false)
                .failureReason(reason)
                .build();
    }

    /**
     * Factory method for creating an account locked audit.
     */
    public static LoginAudit accountLocked(User user, String ipAddress,
                                            String userAgent, int failedAttempts) {
        return LoginAudit.builder()
                .user(user)
                .username(user.getUsername())
                .email(user.getEmail())
                .eventType(EventType.ACCOUNT_LOCKED)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .success(false)
                .failureReason("Too many failed attempts: " + failedAttempts)
                .metadata(Map.of("failedAttempts", failedAttempts))
                .build();
    }

}
