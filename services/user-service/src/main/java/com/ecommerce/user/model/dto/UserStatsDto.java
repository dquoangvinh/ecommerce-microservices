package com.ecommerce.user.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

/**
 * DTO for user statistics (Admin Dashboard).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserStatsDto {

    // Total counts
    private long totalUsers;
    private long activeUsers;
    private long pendingUsers;
    private long lockedUsers;
    private long deactivatedUsers;

    // New users by time period
    private long newUsersToday;
    private long newUsersThisWeek;
    private long newUsersThisMonth;

    // Role breakdown
    private Map<String, Long> usersByRole;

    // Status breakdown
    private Map<String, Long> usersByStatus;

    // Email verification stats
    private long verifiedUsers;
    private long unverifiedUsers;

    // Change percentage (new users this month vs previous month)
    private Double newUsersChange;
}
