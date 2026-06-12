package com.ecommerce.notification.model.dto;

import com.ecommerce.notification.model.entity.Notification;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * DTO for Notification entity.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationDto {

    private String id;
    private UUID userId;
    private Notification.NotificationType type;
    private Notification.NotificationChannel channel;
    private String subject;
    private String content;
    private Notification.NotificationStatus status;
    private boolean read;
    private Instant readAt;
    private Instant sentAt;
    private Instant createdAt;
}
