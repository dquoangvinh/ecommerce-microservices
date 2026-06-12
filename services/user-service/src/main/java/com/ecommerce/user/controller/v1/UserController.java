package com.ecommerce.user.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.user.model.dto.UpdateUserRequest;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.service.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.Authentication;
import com.ecommerce.security.util.AuthenticationUtils;
import com.ecommerce.user.repository.UserRepository;
import com.ecommerce.common.exception.ResourceNotFoundException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * User profile controller.
 *
 * <p>Password management (change, reset) is handled by Keycloak directly.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final UserRepository userRepository;

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<UserDto>> getMe(Authentication auth) {
        UUID userId = resolveUserId(auth);
        log.debug("REST request to get current user profile");
        UserDto user = userService.getUserById(userId);
        return ResponseEntity.ok(ApiResponse.success(user));
    }

    @PatchMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<UserDto>> updateMe(
            @Valid @RequestBody UpdateUserRequest request,
            Authentication auth) {
        UUID userId = resolveUserId(auth);
        log.info("REST request to update current user profile");
        UserDto user = userService.updateUser(userId, request);
        return ResponseEntity.ok(ApiResponse.success(user, "Profile updated successfully"));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or @userSecurity.isOwner(#id)")
    public ResponseEntity<ApiResponse<UserDto>> getUserById(@PathVariable UUID id) {
        log.debug("REST request to get user: {}", id);
        UserDto user = userService.getUserById(id);
        return ResponseEntity.ok(ApiResponse.success(user));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or @userSecurity.isOwner(#id)")
    public ResponseEntity<ApiResponse<UserDto>> updateUser(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRequest request) {
        log.info("REST request to update user: {}", id);
        UserDto user = userService.updateUser(id, request);
        return ResponseEntity.ok(ApiResponse.success(user, "User updated successfully"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<UserDto>> updateUserStatus(
            @PathVariable UUID id,
            @RequestBody java.util.Map<String, String> body) {
        String status = body.get("status");
        log.info("REST request to update user status: {} -> {}", id, status);
        UserDto user = userService.updateUserStatus(id, status);
        return ResponseEntity.ok(ApiResponse.success(user, "User status updated"));
    }

    /**
     * Ensure a local profile exists for the authenticated Keycloak user.
     *
     * <p>Called by the frontend on first sign-in (NextAuth jwt callback) to create
     * a PostgreSQL profile record for users who authenticated via Keycloak but
     * don't yet have a local profile (e.g., users created directly in Keycloak
     * admin console).</p>
     *
     * <p>Idempotent: returns existing profile if it already exists.</p>
     */
    @PostMapping("/ensure-profile")
    public ResponseEntity<ApiResponse<UserDto>> ensureProfile(
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest request) {
        UUID keycloakUserId = UUID.fromString(jwt.getSubject());
        String email = jwt.getClaimAsString("email");
        String name = jwt.getClaimAsString("name");
        log.info("REST request to ensure profile for Keycloak user: {}", keycloakUserId);

        UserDto user = userService.findOrCreateProfile(keycloakUserId, email, name);

        // Stamp last login + audit. Separate from profile sync so a future
        // failure here can't break the signin path's profile bootstrap.
        try {
            userService.recordLoginActivity(user.getId(), extractClientIp(request),
                    request.getHeader("User-Agent"));
        } catch (Exception ex) {
            log.warn("Failed to record login activity for user {}: {}", user.getId(), ex.getMessage());
        }
        return ResponseEntity.ok(ApiResponse.success(user));
    }

    /**
     * Extract the originating client IP, honoring the gateway-injected
     * {@code X-Forwarded-For} header (first hop = real client). Falls back
     * to the direct remote address when the header is absent.
     */
    private static String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int comma = forwarded.indexOf(',');
            return (comma >= 0 ? forwarded.substring(0, comma) : forwarded).trim();
        }
        return request.getRemoteAddr();
    }

    private UUID resolveUserId(Authentication auth) {
        UUID keycloakId = AuthenticationUtils.extractUserId(auth);
        return userRepository.findByKeycloakId(keycloakId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "keycloakId", keycloakId))
                .getId();
    }
}
