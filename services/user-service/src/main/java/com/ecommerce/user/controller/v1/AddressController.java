package com.ecommerce.user.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.user.model.dto.AddressDto;
import com.ecommerce.user.model.dto.CreateAddressRequest;
import com.ecommerce.user.model.dto.UpdateAddressRequest;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.UserRepository;
import com.ecommerce.user.service.AddressService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import com.ecommerce.security.util.AuthenticationUtils;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * REST Controller for managing the authenticated user's addresses.
 *
 * <p>Uses the {@code /users/me/} pattern (Spotify, GitHub, Google convention):
 * the server extracts user identity from the JWT {@code sub} claim — the frontend
 * never sends a user ID in the path. This eliminates IDOR vulnerabilities and
 * avoids any mismatch between session IDs and backend identity.</p>
 *
 * <p>For admin access to other users' addresses, see
 * {@code GET /api/v1/admin/users/{userId}/addresses} below.</p>
 *
 * Endpoints:
 * - GET    /api/v1/users/me/addresses              - List my addresses
 * - POST   /api/v1/users/me/addresses              - Add new address
 * - PUT    /api/v1/users/me/addresses/{addressId}   - Update my address
 * - DELETE /api/v1/users/me/addresses/{addressId}   - Delete my address
 * - GET    /api/v1/admin/users/{userId}/addresses   - Admin: list user's addresses
 */
@Slf4j
@RestController
@RequiredArgsConstructor
public class AddressController {

    private final AddressService addressService;
    private final UserRepository userRepository;

    // ──────────────────────────────────────────────────────────────────
    // /users/me/addresses — authenticated user manages own addresses
    // ──────────────────────────────────────────────────────────────────

    @GetMapping("/api/v1/users/me/addresses")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<AddressDto>>> getMyAddresses(Authentication auth) {
        User user = resolveAuthenticatedUser(auth);
        log.debug("REST request to get addresses for authenticated user (internal: {})", user.getId());
        List<AddressDto> addresses = addressService.getUserAddresses(user.getId());
        return ResponseEntity.ok(ApiResponse.success(addresses));
    }

    @PostMapping("/api/v1/users/me/addresses")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AddressDto>> createMyAddress(
            @Valid @RequestBody CreateAddressRequest request,
            Authentication auth
    ) {
        User user = resolveAuthenticatedUser(auth);
        log.debug("REST request to create address for authenticated user (internal: {})", user.getId());
        AddressDto created = addressService.createAddress(user.getId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Address created successfully"));
    }

    @PutMapping("/api/v1/users/me/addresses/{addressId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AddressDto>> updateMyAddress(
            @PathVariable UUID addressId,
            @Valid @RequestBody UpdateAddressRequest request,
            Authentication auth
    ) {
        User user = resolveAuthenticatedUser(auth);
        log.debug("REST request to update address {} for authenticated user (internal: {})", addressId, user.getId());
        AddressDto updated = addressService.updateAddress(user.getId(), addressId, request);
        return ResponseEntity.ok(ApiResponse.success(updated, "Address updated successfully"));
    }

    @DeleteMapping("/api/v1/users/me/addresses/{addressId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> deleteMyAddress(
            @PathVariable UUID addressId,
            Authentication auth
    ) {
        User user = resolveAuthenticatedUser(auth);
        log.debug("REST request to delete address {} for authenticated user (internal: {})", addressId, user.getId());
        addressService.deleteAddress(user.getId(), addressId);
        return ResponseEntity.ok(ApiResponse.success(null, "Address deleted successfully"));
    }

    // ──────────────────────────────────────────────────────────────────
    // /admin/users/{userId}/addresses — admin views any user's addresses
    // ──────────────────────────────────────────────────────────────────

    @GetMapping("/api/v1/admin/users/{userId}/addresses")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<AddressDto>>> getAddressesForUser(
            @PathVariable UUID userId
    ) {
        User user = userRepository.findByKeycloakId(userId)
                .orElseGet(() -> userRepository.findById(userId)
                        .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId)));

        log.debug("Admin request to get addresses for user {} (internal: {})", userId, user.getId());
        List<AddressDto> addresses = addressService.getUserAddresses(user.getId());
        return ResponseEntity.ok(ApiResponse.success(addresses));
    }

    // ──────────────────────────────────────────────────────────────────
    // Helper
    // ──────────────────────────────────────────────────────────────────

    /**
     * Resolve the authenticated user from the JWT {@code sub} claim (Keycloak UUID).
     * No path parameter needed — identity comes entirely from the token.
     */
    private User resolveAuthenticatedUser(Authentication auth) {
        UUID keycloakId = AuthenticationUtils.extractUserId(auth);
        return userRepository.findByKeycloakId(keycloakId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "keycloakId", keycloakId));
    }
}
