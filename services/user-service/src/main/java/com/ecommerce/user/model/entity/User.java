package com.ecommerce.user.model.entity;

import com.ecommerce.common.entity.BaseEntity;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class User extends BaseEntity {

    /**
     * Keycloak user UUID (from JWT 'sub' claim).
     * Separate from the JPA-generated primary key to decouple internal DB identity
     * from external IdP identity (production best practice).
     */
    @Column(name = "keycloak_id", unique = true)
    private UUID keycloakId;

    @Column(name = "username", unique = true, length = 50)
    private String username;

    @Column(name = "full_name", length = 100)
    private String fullName;

    @Column(name = "email", nullable = false, unique = true, length = 100)
    private String email;

    @Column(name = "password")
    private String password;

    @Column(name = "first_name", length = 50)
    private String firstName;

    @Column(name = "last_name", length = 50)
    private String lastName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "nickname", length = 50)
    private String nickname;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "gender", length = 10)
    private String gender;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private UserStatus status = UserStatus.PENDING;

    @Column(name = "email_verified")
    @Builder.Default
    private boolean emailVerified = false;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    // Account Lockout fields (P0-3)
    @Column(name = "failed_login_attempts")
    @Builder.Default
    private int failedLoginAttempts = 0;

    @Column(name = "locked_until")
    private Instant lockedUntil;

    @Column(name = "last_failed_login_at")
    private Instant lastFailedLoginAt;

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, fetch = FetchType.LAZY, orphanRemoval = true)
    @Builder.Default
    private Set<UserRole> roles = new HashSet<>();

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, fetch = FetchType.LAZY, orphanRemoval = true)
    @Builder.Default
    private Set<Address> addresses = new HashSet<>();

    public void addRole(Role role) {
        UserRole userRole = UserRole.builder()
                .user(this)
                .role(role)
                .build();
        roles.add(userRole);
    }

    public void addAddress(Address address) {
        address.setUser(this);
        addresses.add(address);
    }

    public String getDisplayName() {
        if (fullName != null && !fullName.isBlank()) {
            return fullName;
        }
        if (firstName != null || lastName != null) {
            return String.format("%s %s", firstName != null ? firstName : "", lastName != null ? lastName : "").trim();
        }
        return username != null ? username : email;
    }

    /**
     * Check if account is currently locked.
     * Account is locked if lockedUntil is set and is in the future.
     */
    public boolean isLocked() {
        return lockedUntil != null && Instant.now().isBefore(lockedUntil);
    }

    /**
     * Get remaining lockout time in minutes.
     * Returns 0 if not locked.
     */
    public long getRemainingLockoutMinutes() {
        if (!isLocked()) {
            return 0;
        }
        long remainingSeconds = java.time.Duration.between(Instant.now(), lockedUntil).getSeconds();
        return Math.max(0, (remainingSeconds + 59) / 60); // Round up
    }

    /**
     * Record a failed login attempt.
     * Returns the lockout duration in minutes if account becomes locked, 0 otherwise.
     */
    public long recordFailedLoginAttempt(int maxAttempts) {
        this.failedLoginAttempts++;
        this.lastFailedLoginAt = Instant.now();

        if (this.failedLoginAttempts >= maxAttempts) {
            // Progressive lockout: 5min -> 15min -> 30min -> 1hour
            long lockoutMinutes = switch (this.failedLoginAttempts - maxAttempts + 1) {
                case 1 -> 5;   // First lockout: 5 minutes
                case 2 -> 15;  // Second lockout: 15 minutes
                case 3 -> 30;  // Third lockout: 30 minutes
                default -> 60; // Fourth+ lockout: 1 hour
            };
            this.lockedUntil = Instant.now().plusSeconds(lockoutMinutes * 60);
            return lockoutMinutes;
        }
        return 0;
    }

    /**
     * Reset failed login attempts after successful login.
     */
    public void resetFailedLoginAttempts() {
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
        this.lastFailedLoginAt = null;
    }

    /**
     * Unlock account (admin action).
     */
    public void unlock() {
        this.lockedUntil = null;
        // Keep failedLoginAttempts to track abuse patterns
    }

    public enum UserStatus {
        PENDING,
        ACTIVE,
        SUSPENDED,
        DEACTIVATED
    }

}
