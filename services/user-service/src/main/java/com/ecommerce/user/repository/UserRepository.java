package com.ecommerce.user.repository;

import com.ecommerce.user.model.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID>, JpaSpecificationExecutor<User> {

    Optional<User> findByKeycloakId(UUID keycloakId);

    Optional<User> findByUsername(String username);

    Optional<User> findByEmail(String email);

    @Query("SELECT u FROM User u WHERE u.username = :usernameOrEmail OR u.email = :usernameOrEmail")
    Optional<User> findByUsernameOrEmail(@Param("usernameOrEmail") String usernameOrEmail);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    @Query("SELECT u FROM User u WHERE u.deleted = false")
    Page<User> findAllActive(Pageable pageable);

    @Query("SELECT u FROM User u WHERE u.deleted = false AND " +
            "(LOWER(u.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
            "LOWER(u.email) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
            "LOWER(u.firstName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
            "LOWER(u.lastName) LIKE LOWER(CONCAT('%', :keyword, '%')))")
    Page<User> searchUsers(@Param("keyword") String keyword, Pageable pageable);

    // ==================== Admin Stats Queries ====================

    /**
     * Count total users (excluding deleted).
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.deleted = false")
    long countTotalUsers();

    /**
     * Count users by status.
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.deleted = false AND u.status = :status")
    long countByStatus(@Param("status") User.UserStatus status);

    /**
     * Count users created since a specific time.
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.deleted = false AND u.createdAt >= :since")
    long countUsersSince(@Param("since") Instant since);

    /**
     * Count users created between two dates.
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.deleted = false AND u.createdAt >= :startDate AND u.createdAt < :endDate")
    long countUsersBetween(@Param("startDate") Instant startDate, @Param("endDate") Instant endDate);

    /**
     * Count users by email verification status.
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.deleted = false AND u.emailVerified = :verified")
    long countByEmailVerified(@Param("verified") boolean verified);

    /**
     * Count locked users (lockedUntil in the future).
     */
    @Query("SELECT COUNT(u) FROM User u WHERE u.deleted = false AND u.lockedUntil > :now")
    long countLockedUsers(@Param("now") Instant now);

    /**
     * Get users by status breakdown.
     */
    @Query("SELECT u.status, COUNT(u) FROM User u WHERE u.deleted = false GROUP BY u.status")
    List<Object[]> getUserCountByStatus();

}
