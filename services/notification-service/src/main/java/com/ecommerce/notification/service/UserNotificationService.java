package com.ecommerce.notification.service;

import com.ecommerce.notification.mapper.NotificationMapper;
import com.ecommerce.notification.mapper.NotificationPreferenceMapper;
import com.ecommerce.notification.model.dto.NotificationDto;
import com.ecommerce.notification.model.dto.NotificationPreferenceDto;
import com.ecommerce.notification.model.dto.UpdatePreferenceRequest;
import com.ecommerce.notification.model.entity.Notification;
import com.ecommerce.notification.model.entity.NotificationPreference;
import com.ecommerce.notification.repository.NotificationPreferenceRepository;
import com.ecommerce.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Service for user-facing notification operations.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserNotificationService {

    private final NotificationRepository notificationRepository;
    private final NotificationPreferenceRepository preferenceRepository;
    private final NotificationMapper notificationMapper;
    private final NotificationPreferenceMapper preferenceMapper;

    // ==================== Notification Methods ====================

    /**
     * Get all notifications for a user with pagination.
     */
    public Page<NotificationDto> getUserNotifications(UUID userId, Pageable pageable) {
        log.debug("Fetching notifications for user: {}", userId);
        Page<Notification> notifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
        return notifications.map(notificationMapper::toDto);
    }

    /**
     * Get unread notifications for a user with pagination.
     */
    public Page<NotificationDto> getUnreadNotifications(UUID userId, Pageable pageable) {
        log.debug("Fetching unread notifications for user: {}", userId);
        Page<Notification> notifications = notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(userId, pageable);
        return notifications.map(notificationMapper::toDto);
    }

    /**
     * Count unread notifications for a user.
     */
    public long countUnreadNotifications(UUID userId) {
        log.debug("Counting unread notifications for user: {}", userId);
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    /**
     * Get a specific notification by ID.
     */
    public Optional<NotificationDto> getNotificationById(String notificationId, UUID userId) {
        log.debug("Fetching notification: {} for user: {}", notificationId, userId);
        return notificationRepository.findById(notificationId)
                .filter(n -> n.getUserId().equals(userId))
                .map(notificationMapper::toDto);
    }

    /**
     * Mark a notification as read.
     */
    public Optional<NotificationDto> markAsRead(String notificationId, UUID userId) {
        log.debug("Marking notification as read: {} for user: {}", notificationId, userId);
        return notificationRepository.findById(notificationId)
                .filter(n -> n.getUserId().equals(userId))
                .map(notification -> {
                    if (!notification.isRead()) {
                        notification.setRead(true);
                        notification.setReadAt(Instant.now());
                        notificationRepository.save(notification);
                        log.info("Notification {} marked as read", notificationId);
                    }
                    return notificationMapper.toDto(notification);
                });
    }

    /**
     * Mark all notifications as read for a user.
     */
    public long markAllAsRead(UUID userId) {
        log.debug("Marking all notifications as read for user: {}", userId);

        long count = 0;
        int pageSize = 100;
        int pageNumber = 0;
        Page<Notification> page;

        do {
            page = notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(
                    userId, PageRequest.of(pageNumber, pageSize)
            );

            for (Notification notification : page.getContent()) {
                notification.setRead(true);
                notification.setReadAt(Instant.now());
                notificationRepository.save(notification);
                count++;
            }

            pageNumber++;
        } while (page.hasNext());

        log.info("Marked {} notifications as read for user: {}", count, userId);
        return count;
    }

    /**
     * Delete a notification.
     */
    public boolean deleteNotification(String notificationId, UUID userId) {
        log.debug("Deleting notification: {} for user: {}", notificationId, userId);
        return notificationRepository.findById(notificationId)
                .filter(n -> n.getUserId().equals(userId))
                .map(notification -> {
                    notificationRepository.delete(notification);
                    log.info("Notification {} deleted", notificationId);
                    return true;
                })
                .orElse(false);
    }

    // ==================== Preference Methods ====================

    /**
     * Get notification preferences for a user.
     * Creates default preferences if none exist.
     */
    public NotificationPreferenceDto getPreferences(UUID userId) {
        log.debug("Fetching notification preferences for user: {}", userId);
        NotificationPreference preference = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> createDefaultPreferences(userId));
        return preferenceMapper.toDto(preference);
    }

    /**
     * Update notification preferences for a user.
     */
    public NotificationPreferenceDto updatePreferences(UUID userId, UpdatePreferenceRequest request) {
        log.debug("Updating notification preferences for user: {}", userId);

        NotificationPreference preference = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> createDefaultPreferences(userId));

        preferenceMapper.updateFromRequest(preference, request);
        NotificationPreference saved = preferenceRepository.save(preference);

        log.info("Updated notification preferences for user: {}", userId);
        return preferenceMapper.toDto(saved);
    }

    /**
     * Toggle email notifications.
     */
    public NotificationPreferenceDto toggleEmail(UUID userId, boolean enabled) {
        log.debug("Toggling email notifications for user: {} to {}", userId, enabled);

        NotificationPreference preference = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> createDefaultPreferences(userId));

        preference.setEmailEnabled(enabled);
        preference.setUpdatedAt(Instant.now());
        NotificationPreference saved = preferenceRepository.save(preference);

        return preferenceMapper.toDto(saved);
    }

    /**
     * Create default notification preferences for a user.
     */
    private NotificationPreference createDefaultPreferences(UUID userId) {
        log.debug("Creating default notification preferences for user: {}", userId);
        NotificationPreference preference = NotificationPreference.builder()
                .userId(userId)
                .build();
        return preferenceRepository.save(preference);
    }
}
