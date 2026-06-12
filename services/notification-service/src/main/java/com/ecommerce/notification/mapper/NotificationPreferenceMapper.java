package com.ecommerce.notification.mapper;

import com.ecommerce.notification.model.dto.NotificationPreferenceDto;
import com.ecommerce.notification.model.dto.UpdatePreferenceRequest;
import com.ecommerce.notification.model.entity.NotificationPreference;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Mapper for NotificationPreference entity to DTO conversion.
 */
@Component
public class NotificationPreferenceMapper {

    /**
     * Convert NotificationPreference entity to DTO.
     */
    public NotificationPreferenceDto toDto(NotificationPreference preference) {
        if (preference == null) {
            return null;
        }

        return NotificationPreferenceDto.builder()
                .id(preference.getId())
                .userId(preference.getUserId())
                .emailEnabled(preference.isEmailEnabled())
                .emailOrderUpdates(preference.isEmailOrderUpdates())
                .emailPromotions(preference.isEmailPromotions())
                .emailNewsletter(preference.isEmailNewsletter())
                .createdAt(preference.getCreatedAt())
                .updatedAt(preference.getUpdatedAt())
                .build();
    }

    /**
     * Update existing preference entity from request DTO.
     * Only non-null fields are updated.
     */
    public void updateFromRequest(NotificationPreference preference, UpdatePreferenceRequest request) {
        if (request == null) {
            return;
        }

        if (request.getEmailEnabled() != null) {
            preference.setEmailEnabled(request.getEmailEnabled());
        }
        if (request.getEmailOrderUpdates() != null) {
            preference.setEmailOrderUpdates(request.getEmailOrderUpdates());
        }
        if (request.getEmailPromotions() != null) {
            preference.setEmailPromotions(request.getEmailPromotions());
        }
        if (request.getEmailNewsletter() != null) {
            preference.setEmailNewsletter(request.getEmailNewsletter());
        }

        preference.setUpdatedAt(Instant.now());
    }
}
