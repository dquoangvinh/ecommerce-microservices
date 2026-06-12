package com.ecommerce.notification.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.notification.model.dto.NotificationDto;
import com.ecommerce.notification.service.UserNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * REST Controller for user notification operations.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final UserNotificationService userNotificationService;

    /**
     * Get all notifications for the current user.
     */
    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Page<NotificationDto>>> getNotifications(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to get notifications for user: {}", userId);
        Page<NotificationDto> notifications = userNotificationService.getUserNotifications(userId, pageable);
        return ResponseEntity.ok(ApiResponse.success(notifications));
    }

    /**
     * Get unread notifications for the current user.
     */
    @GetMapping("/unread")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Page<NotificationDto>>> getUnreadNotifications(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to get unread notifications for user: {}", userId);
        Page<NotificationDto> notifications = userNotificationService.getUnreadNotifications(userId, pageable);
        return ResponseEntity.ok(ApiResponse.success(notifications));
    }

    /**
     * Get count of unread notifications.
     */
    @GetMapping("/unread/count")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Long>>> getUnreadCount(
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to get unread notification count for user: {}", userId);
        long count = userNotificationService.countUnreadNotifications(userId);
        return ResponseEntity.ok(ApiResponse.success(Map.of("count", count)));
    }

    /**
     * Mark a notification as read.
     */
    @PatchMapping("/{id}/read")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<NotificationDto>> markAsRead(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String id
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to mark notification as read: {} for user: {}", id, userId);
        return userNotificationService.markAsRead(id, userId)
                .map(notification -> ResponseEntity.ok(ApiResponse.success(notification, "Notification marked as read")))
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Mark all notifications as read.
     */
    @PatchMapping("/read-all")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Long>>> markAllAsRead(
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to mark all notifications as read for user: {}", userId);
        long count = userNotificationService.markAllAsRead(userId);
        return ResponseEntity.ok(ApiResponse.success(
                Map.of("markedAsRead", count),
                "All notifications marked as read"
        ));
    }

}
