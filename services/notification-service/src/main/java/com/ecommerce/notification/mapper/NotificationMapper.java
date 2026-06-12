package com.ecommerce.notification.mapper;

import com.ecommerce.notification.model.dto.NotificationDto;
import com.ecommerce.notification.model.entity.Notification;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Mapper for Notification entity to DTO conversion.
 */
@Component
public class NotificationMapper {

    /**
     * Convert Notification entity to DTO.
     */
    public NotificationDto toDto(Notification notification) {
        if (notification == null) {
            return null;
        }

        return NotificationDto.builder()
                .id(notification.getId())
                .userId(notification.getUserId())
                .type(notification.getType())
                .channel(notification.getChannel())
                .subject(notification.getSubject())
                .content(notification.getContent())
                .status(notification.getStatus())
                .read(notification.isRead())
                .readAt(notification.getReadAt())
                .sentAt(notification.getSentAt())
                .createdAt(notification.getCreatedAt())
                .build();
    }

    /**
     * Convert list of Notification entities to DTOs.
     */
    public List<NotificationDto> toDtoList(List<Notification> notifications) {
        if (notifications == null) {
            return List.of();
        }

        return notifications.stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }
}
