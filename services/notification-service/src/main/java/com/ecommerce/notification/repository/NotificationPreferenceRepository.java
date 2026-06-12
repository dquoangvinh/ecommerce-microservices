package com.ecommerce.notification.repository;

import com.ecommerce.notification.model.entity.NotificationPreference;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

/**
 * MongoDB Repository for NotificationPreference documents.
 */
@Repository
public interface NotificationPreferenceRepository extends MongoRepository<NotificationPreference, String> {

    /**
     * Find preferences by user ID.
     */
    Optional<NotificationPreference> findByUserId(UUID userId);

    /**
     * Check if preferences exist for a user.
     */
    boolean existsByUserId(UUID userId);

    /**
     * Delete preferences by user ID.
     */
    void deleteByUserId(UUID userId);
}
