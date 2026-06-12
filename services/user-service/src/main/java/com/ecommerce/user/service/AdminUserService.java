package com.ecommerce.user.service;

import com.ecommerce.common.dto.PageResponse;
import com.ecommerce.user.mapper.UserMapper;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.model.dto.UserStatsDto;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.UserRepository;
import com.ecommerce.user.repository.UserSpecifications;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Service for admin user operations and statistics.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;

    /**
     * Get user statistics for admin dashboard.
     */
    @Transactional(readOnly = true)
    public UserStatsDto getUserStats() {
        log.debug("Fetching user statistics");

        Instant now = Instant.now();
        Instant startOfToday = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant startOfWeek = LocalDate.now().minusDays(7).atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant startOfMonth = LocalDate.now().minusDays(30).atStartOfDay(ZoneId.systemDefault()).toInstant();

        // Total counts
        long totalUsers = userRepository.countTotalUsers();
        long activeUsers = userRepository.countByStatus(User.UserStatus.ACTIVE);
        long pendingUsers = userRepository.countByStatus(User.UserStatus.PENDING);
        long lockedUsers = userRepository.countLockedUsers(now);
        long deactivatedUsers = userRepository.countByStatus(User.UserStatus.DEACTIVATED);

        // New users by time period
        long newUsersToday = userRepository.countUsersSince(startOfToday);
        long newUsersThisWeek = userRepository.countUsersSince(startOfWeek);
        long newUsersThisMonth = userRepository.countUsersSince(startOfMonth);

        // Status breakdown
        Map<String, Long> usersByStatus = new HashMap<>();
        List<Object[]> statusCounts = userRepository.getUserCountByStatus();
        for (Object[] row : statusCounts) {
            User.UserStatus status = (User.UserStatus) row[0];
            Long count = (Long) row[1];
            usersByStatus.put(status.name(), count);
        }

        // Email verification stats
        long verifiedUsers = userRepository.countByEmailVerified(true);
        long unverifiedUsers = userRepository.countByEmailVerified(false);

        // New users change: this month vs previous month
        Instant previousMonthStart = LocalDate.now().minusDays(60).atStartOfDay(ZoneId.systemDefault()).toInstant();
        long previousMonthNewUsers = userRepository.countUsersBetween(previousMonthStart, startOfMonth);
        Double newUsersChange = calculatePercentChange(previousMonthNewUsers, newUsersThisMonth);

        return UserStatsDto.builder()
                .totalUsers(totalUsers)
                .activeUsers(activeUsers)
                .pendingUsers(pendingUsers)
                .lockedUsers(lockedUsers)
                .deactivatedUsers(deactivatedUsers)
                .newUsersToday(newUsersToday)
                .newUsersThisWeek(newUsersThisWeek)
                .newUsersThisMonth(newUsersThisMonth)
                .usersByStatus(usersByStatus)
                .verifiedUsers(verifiedUsers)
                .unverifiedUsers(unverifiedUsers)
                .newUsersChange(newUsersChange)
                .build();
    }

    private Double calculatePercentChange(long previous, long current) {
        if (previous == 0) {
            return current > 0 ? 100.0 : 0.0;
        }
        return BigDecimal.valueOf(current - previous)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(previous), 2, RoundingMode.HALF_UP)
                .doubleValue();
    }

    /**
     * Get users with advanced filters.
     */
    @Transactional(readOnly = true)
    public PageResponse<UserDto> getUsersWithFilters(
            String keyword,
            User.UserStatus status,
            Boolean emailVerified,
            LocalDate startDate,
            LocalDate endDate,
            Pageable pageable
    ) {
        log.debug("Fetching users with filters: keyword={}, status={}, emailVerified={}", keyword, status, emailVerified);

        // If keyword is provided, use search query
        if (keyword != null && !keyword.isBlank()) {
            Page<User> users = userRepository.searchUsers(keyword.trim(), pageable);
            return PageResponse.from(users, userMapper::toDto);
        }

        Instant startInstant = startDate != null
                ? startDate.atStartOfDay(ZoneId.systemDefault()).toInstant()
                : null;
        Instant endInstant = endDate != null
                ? endDate.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant()
                : null;

        Specification<User> spec = Specification.where(UserSpecifications.isNotDeleted())
                .and(UserSpecifications.hasStatus(status))
                .and(UserSpecifications.hasEmailVerified(emailVerified))
                .and(UserSpecifications.createdAfter(startInstant))
                .and(UserSpecifications.createdBefore(endInstant));

        Page<User> users = userRepository.findAll(spec, pageable);

        return PageResponse.from(users, userMapper::toDto);
    }
}
