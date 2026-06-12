package com.ecommerce.user.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.common.dto.PageResponse;
import com.ecommerce.user.model.dto.CreateUserRequest;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.model.dto.UserStatsDto;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.service.AdminUserService;
import com.ecommerce.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

/**
 * Admin REST Controller for User statistics and management.
 * All endpoints require ADMIN role.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final AdminUserService adminUserService;
    private final UserService userService;

    /**
     * Create a new user account (admin-initiated).
     *
     * <p>Creates the user in both Keycloak (identity) and PostgreSQL (profile).
     * Uses compensating transaction: if local DB fails, Keycloak user is rolled back.</p>
     *
     * @param request User details (fullName, email, password)
     * @return Created user profile
     */
    @PostMapping
    public ResponseEntity<ApiResponse<UserDto>> createUser(
            @Valid @RequestBody CreateUserRequest request) {
        log.info("Admin request to create user: {}", request.getEmail());
        UserDto user = userService.createUser(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(user, "User created successfully"));
    }

    /**
     * Get user statistics for dashboard.
     *
     * @return User stats including counts by status, new users by period
     */
    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<UserStatsDto>> getUserStats() {
        log.debug("REST request to get user statistics");
        UserStatsDto stats = adminUserService.getUserStats();
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    /**
     * Get users with advanced filters.
     *
     * @param status User status filter
     * @param emailVerified Email verification filter
     * @param startDate Start date filter (user created after)
     * @param endDate End date filter (user created before)
     * @param pageable Pagination
     * @return Page of filtered users
     */
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<UserDto>>> getUsersWithFilters(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) User.UserStatus status,
            @RequestParam(required = false) Boolean emailVerified,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        log.debug("REST request to get users with filters, keyword={}", keyword);
        PageResponse<UserDto> users = adminUserService.getUsersWithFilters(
                keyword, status, emailVerified, startDate, endDate, pageable
        );
        return ResponseEntity.ok(ApiResponse.success(users));
    }
}
