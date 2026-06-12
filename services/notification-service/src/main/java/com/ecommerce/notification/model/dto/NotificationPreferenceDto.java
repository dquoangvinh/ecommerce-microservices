package com.ecommerce.notification.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * DTO for NotificationPreference entity.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationPreferenceDto {

    private String id;
    private UUID userId;

    // Email notification settings
    private boolean emailEnabled;
    private boolean emailOrderUpdates;
    private boolean emailPromotions;
    private boolean emailNewsletter;

    private Instant createdAt;
    private Instant updatedAt;
}
