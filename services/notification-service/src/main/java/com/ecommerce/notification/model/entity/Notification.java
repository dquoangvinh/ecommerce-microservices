package com.ecommerce.notification.model.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;
import java.util.UUID;

/**
 * MongoDB document for storing notifications.
 *
 * Indexes defined:
 * - userId: Find all notifications for a specific user
 * - status: Find pending/failed notifications for retry processing
 * - createdAt: Time-based queries, TTL cleanup (30 days)
 * - (userId, type): Filter notifications by type for a user
 * - (userId, createdAt): User's notification history sorted by date
 */
@Document(collection = "notifications")
@CompoundIndexes({
    @CompoundIndex(name = "idx_user_type", def = "{'userId': 1, 'type': 1}"),
    @CompoundIndex(name = "idx_user_created", def = "{'userId': 1, 'createdAt': -1}"),
    @CompoundIndex(name = "idx_user_read", def = "{'userId': 1, 'read': 1}")
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Notification {
    @Id
    private String id;

    @Indexed(name = "idx_userId")
    private UUID userId;

    private NotificationType type;
    private NotificationChannel channel;
    private String recipient;
    private String subject;
    private String content;

    @Indexed(name = "idx_status")
    private NotificationStatus status;

    @Builder.Default
    @Indexed(name = "idx_read")
    private boolean read = false;

    private Instant readAt;
    private String errorMessage;
    private Instant sentAt;

    @Builder.Default
    @Indexed(name = "idx_createdAt", expireAfter = "30d")  // TTL: auto-delete after 30 days
    private Instant createdAt = Instant.now();

    public enum NotificationType { ORDER_CONFIRMATION, ORDER_SHIPPED, ORDER_DELIVERED, ORDER_CANCELLED, PASSWORD_RESET, WELCOME, PROMOTION }
    public enum NotificationChannel { EMAIL }
    public enum NotificationStatus { PENDING, SENT, FAILED }
}
