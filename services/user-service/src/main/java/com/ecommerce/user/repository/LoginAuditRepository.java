package com.ecommerce.user.repository;

import com.ecommerce.user.model.entity.LoginAudit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Repository for login audit operations.
 */
@Repository
public interface LoginAuditRepository extends JpaRepository<LoginAudit, UUID> {

    /**
     * Find all audit events for a user, ordered by most recent first.
     */
    Page<LoginAudit> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    /**
     * Find all audit events by username.
     */
    Page<LoginAudit> findByUsernameOrderByCreatedAtDesc(String username, Pageable pageable);

    /**
     * Find all audit events by email.
     */
    Page<LoginAudit> findByEmailOrderByCreatedAtDesc(String email, Pageable pageable);

    /**
     * Find all audit events by IP address.
     */
    Page<LoginAudit> findByIpAddressOrderByCreatedAtDesc(String ipAddress, Pageable pageable);

    /**
     * Find all audit events by type.
     */
    Page<LoginAudit> findByEventTypeOrderByCreatedAtDesc(
            LoginAudit.EventType eventType, Pageable pageable);

    /**
     * Find failed login attempts from a specific IP in a time window.
     * Used for detecting brute force attacks.
     */
    @Query("SELECT COUNT(a) FROM LoginAudit a " +
           "WHERE a.ipAddress = :ipAddress " +
           "AND a.eventType = 'LOGIN_FAILED' " +
           "AND a.createdAt >= :since")
    long countFailedLoginsByIpSince(
            @Param("ipAddress") String ipAddress,
            @Param("since") Instant since);

    /**
     * Find recent login events for a user.
     */
    List<LoginAudit> findTop10ByUserIdAndEventTypeOrderByCreatedAtDesc(
            UUID userId, LoginAudit.EventType eventType);

    /**
     * Find recent successful logins for risk assessment (P3-2).
     */
    @Query("SELECT a FROM LoginAudit a WHERE a.user.id = :userId " +
           "AND a.eventType = 'LOGIN_SUCCESS' " +
           "AND a.success = true " +
           "ORDER BY a.createdAt DESC " +
           "LIMIT :limit")
    List<LoginAudit> findRecentSuccessfulLogins(
            @Param("userId") UUID userId,
            @Param("limit") int limit);

    /**
     * Find all events within a time range.
     */
    Page<LoginAudit> findByCreatedAtBetweenOrderByCreatedAtDesc(
            Instant startTime, Instant endTime, Pageable pageable);

    /**
     * Search audit logs with multiple criteria.
     */
    @Query("SELECT a FROM LoginAudit a WHERE " +
           "(:userId IS NULL OR a.user.id = :userId) AND " +
           "(:eventType IS NULL OR a.eventType = :eventType) AND " +
           "(:success IS NULL OR a.success = :success) AND " +
           "(:ipAddress IS NULL OR a.ipAddress = :ipAddress) AND " +
           "(:startTime IS NULL OR a.createdAt >= :startTime) AND " +
           "(:endTime IS NULL OR a.createdAt <= :endTime) " +
           "ORDER BY a.createdAt DESC")
    Page<LoginAudit> searchAuditLogs(
            @Param("userId") UUID userId,
            @Param("eventType") LoginAudit.EventType eventType,
            @Param("success") Boolean success,
            @Param("ipAddress") String ipAddress,
            @Param("startTime") Instant startTime,
            @Param("endTime") Instant endTime,
            Pageable pageable);

    /**
     * Delete old audit logs for retention policy.
     * Default: 90 days.
     */
    @Modifying
    @Query("DELETE FROM LoginAudit a WHERE a.createdAt < :cutoffDate")
    int deleteOlderThan(@Param("cutoffDate") Instant cutoffDate);

    /**
     * Count events by type for statistics.
     */
    @Query("SELECT a.eventType, COUNT(a) FROM LoginAudit a " +
           "WHERE a.createdAt >= :since " +
           "GROUP BY a.eventType")
    List<Object[]> countEventsByTypeSince(@Param("since") Instant since);

    /**
     * Find suspicious IPs with many failed logins.
     */
    @Query("SELECT a.ipAddress, COUNT(a) as cnt FROM LoginAudit a " +
           "WHERE a.eventType = 'LOGIN_FAILED' " +
           "AND a.createdAt >= :since " +
           "GROUP BY a.ipAddress " +
           "HAVING COUNT(a) >= :threshold " +
           "ORDER BY cnt DESC")
    List<Object[]> findSuspiciousIps(
            @Param("since") Instant since,
            @Param("threshold") long threshold);

}
