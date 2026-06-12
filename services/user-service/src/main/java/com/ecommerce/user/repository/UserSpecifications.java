package com.ecommerce.user.repository;

import com.ecommerce.user.model.entity.User;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;

/**
 * JPA Specifications for dynamic User filtering.
 *
 * <p>Each static method returns a {@link Specification} that evaluates to a
 * conjunction (always true) when the parameter is null, effectively skipping
 * that filter. This avoids the PostgreSQL "could not determine data type of
 * parameter" error that occurs with JPQL {@code :param IS NULL} patterns.</p>
 *
 * <p>Usage: combine with {@code Specification.where(...).and(...)} in the service layer.</p>
 */
public final class UserSpecifications {

    private UserSpecifications() {
    }

    /**
     * No-op specification that always evaluates to true (conjunction).
     * Used when a filter parameter is null to effectively skip the condition.
     */
    private static Specification<User> noOp() {
        return (root, query, cb) -> cb.conjunction();
    }

    public static Specification<User> isNotDeleted() {
        return (root, query, cb) -> cb.isFalse(root.get("deleted"));
    }

    public static Specification<User> hasStatus(User.UserStatus status) {
        if (status == null) {
            return noOp();
        }
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<User> hasEmailVerified(Boolean emailVerified) {
        if (emailVerified == null) {
            return noOp();
        }
        return (root, query, cb) -> cb.equal(root.get("emailVerified"), emailVerified);
    }

    public static Specification<User> createdAfter(Instant startDate) {
        if (startDate == null) {
            return noOp();
        }
        return (root, query, cb) -> cb.greaterThanOrEqualTo(root.get("createdAt"), startDate);
    }

    public static Specification<User> createdBefore(Instant endDate) {
        if (endDate == null) {
            return noOp();
        }
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.get("createdAt"), endDate);
    }
}
