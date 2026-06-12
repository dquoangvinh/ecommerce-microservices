package com.ecommerce.notification.model.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.UUID;

/**
 * MongoDB document for storing user notification preferences.
 * Each user has one preference document.
 */
@Document(collection = "notification_preferences")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationPreference {

    @Id
    private String id;

    @Indexed(unique = true)
    private UUID userId;

    // Email notification settings
    @Builder.Default
    private boolean emailEnabled = true;

    @Builder.Default
    private boolean emailOrderUpdates = true;

    @Builder.Default
    private boolean emailPromotions = true;

    @Builder.Default
    private boolean emailNewsletter = false;

    @Builder.Default
    private Instant createdAt = Instant.now();

    private Instant updatedAt;

    /**
     * Check if a notification type is enabled for email.
     */
    public boolean isNotificationEnabled(Notification.NotificationType type) {
        return emailEnabled && isEmailTypeEnabled(type);
    }

    private boolean isEmailTypeEnabled(Notification.NotificationType type) {
        return switch (type) {
            case ORDER_CONFIRMATION, ORDER_SHIPPED, ORDER_DELIVERED, ORDER_CANCELLED -> emailOrderUpdates;
            case PROMOTION -> emailPromotions;
            case WELCOME, PASSWORD_RESET -> true; // Always enabled
        };
    }
}
