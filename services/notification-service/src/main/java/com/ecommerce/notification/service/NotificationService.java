package com.ecommerce.notification.service;

import com.ecommerce.notification.model.entity.Notification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

/**
 * Service for recording notification audit records in MongoDB.
 * Actual email sending is handled by {@link EmailService}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {
    private final MongoTemplate mongoTemplate;

    /**
     * Save a notification audit record to MongoDB.
     * This does NOT send email — use {@link EmailService} for that.
     */
    public void recordNotification(UUID userId, Notification.NotificationType type, String recipient, String subject, String content) {
        Notification notification = Notification.builder()
                .userId(userId)
                .type(type)
                .channel(Notification.NotificationChannel.EMAIL)
                .recipient(recipient)
                .subject(subject)
                .content(content)
                .status(Notification.NotificationStatus.SENT)
                .sentAt(Instant.now())
                .build();

        mongoTemplate.save(notification);
        log.debug("Notification record saved for {} to {}", type, recipient);
    }

    /**
     * Save a failed notification audit record.
     */
    public void recordFailedNotification(UUID userId, Notification.NotificationType type, String recipient, String subject, String errorMessage) {
        Notification notification = Notification.builder()
                .userId(userId)
                .type(type)
                .channel(Notification.NotificationChannel.EMAIL)
                .recipient(recipient)
                .subject(subject)
                .status(Notification.NotificationStatus.FAILED)
                .errorMessage(errorMessage)
                .build();

        mongoTemplate.save(notification);
        log.debug("Failed notification record saved for {} to {}: {}", type, recipient, errorMessage);
    }
}
