package com.ecommerce.notification.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.notification.model.dto.NotificationPreferenceDto;
import com.ecommerce.notification.model.dto.UpdatePreferenceRequest;
import com.ecommerce.notification.service.UserNotificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * REST Controller for user notification preferences.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/notifications/preferences")
@RequiredArgsConstructor
public class NotificationPreferencesController {

    private final UserNotificationService userNotificationService;

    /**
     * Get notification preferences for the current user.
     */
    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<NotificationPreferenceDto>> getPreferences(
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to get notification preferences for user: {}", userId);
        NotificationPreferenceDto preferences = userNotificationService.getPreferences(userId);
        return ResponseEntity.ok(ApiResponse.success(preferences));
    }

    /**
     * Update notification preferences for the current user.
     */
    @PutMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<NotificationPreferenceDto>> updatePreferences(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdatePreferenceRequest request
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        log.debug("REST request to update notification preferences for user: {}", userId);
        NotificationPreferenceDto preferences = userNotificationService.updatePreferences(userId, request);
        return ResponseEntity.ok(ApiResponse.success(preferences, "Preferences updated"));
    }

}
