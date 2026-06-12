package com.ecommerce.order.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.service.AdminOrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Admin REST Controller for Order statistics and management.
 * All endpoints require ADMIN role.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/admin/orders")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminOrderController {

    private final AdminOrderService adminOrderService;

    /**
     * Get order statistics for dashboard.
     *
     * @param range Time range for comparison (e.g., "7d", "30d", "90d")
     * @return Order stats including counts by status, revenue by period, change percentages
     */
    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<OrderStatsDto>> getOrderStats(
            @RequestParam(defaultValue = "30d") String range
    ) {
        log.debug("REST request to get order statistics, range={}", range);
        int rangeDays = parseRangeDays(range);
        OrderStatsDto stats = adminOrderService.getOrderStats(rangeDays);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    private int parseRangeDays(String range) {
        if (range == null || range.isBlank()) return 30;
        String cleaned = range.trim().toLowerCase().replace("d", "");
        try {
            int days = Integer.parseInt(cleaned);
            return Math.max(1, Math.min(days, 365));
        } catch (NumberFormatException e) {
            return 30;
        }
    }

    /**
     * Get revenue report for a date range.
     *
     * @param startDate Start date (default: 30 days ago)
     * @param endDate End date (default: today)
     * @param period Period type: DAILY, WEEKLY, MONTHLY (default: DAILY)
     * @return Revenue report with data points
     */
    @GetMapping("/reports/revenue")
    public ResponseEntity<ApiResponse<RevenueReportDto>> getRevenueReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "DAILY") String period
    ) {
        log.debug("REST request to get revenue report: {} to {}", startDate, endDate);

        // Default to last 30 days if not specified
        if (endDate == null) {
            endDate = LocalDate.now();
        }
        if (startDate == null) {
            startDate = endDate.minusDays(30);
        }

        RevenueReportDto report = adminOrderService.getRevenueReport(startDate, endDate, period);
        return ResponseEntity.ok(ApiResponse.success(report));
    }

    /**
     * Get orders with advanced filters.
     *
     * @param status Order status filter
     * @param startDate Start date filter
     * @param endDate End date filter
     * @param userId User ID filter
     * @param minAmount Minimum order amount
     * @param maxAmount Maximum order amount
     * @param pageable Pagination
     * @return Page of filtered orders
     */
    @GetMapping
    public ResponseEntity<ApiResponse<Page<OrderDto>>> getOrdersWithFilters(
            @RequestParam(required = false) Order.OrderStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) UUID userId,
            @RequestParam(required = false) BigDecimal minAmount,
            @RequestParam(required = false) BigDecimal maxAmount,
            @RequestParam(required = false) String orderNumber,
            @PageableDefault(size = 20, sort = "createdAt") Pageable pageable
    ) {
        log.debug("REST request to get orders with filters, orderNumber={}", orderNumber);
        Page<OrderDto> orders = adminOrderService.getOrdersWithFilters(
                status, startDate, endDate, userId, minAmount, maxAmount, orderNumber, pageable
        );
        return ResponseEntity.ok(ApiResponse.success(orders));
    }

    /**
     * Get a single order by ID.
     */
    @GetMapping("/{orderId}")
    public ResponseEntity<ApiResponse<OrderDto>> getOrderById(@PathVariable UUID orderId) {
        log.debug("REST request to get order by ID: {}", orderId);
        OrderDto order = adminOrderService.getOrderById(orderId);
        return ResponseEntity.ok(ApiResponse.success(order));
    }

    /**
     * Get a single order by human-readable order number (exact match).
     * Two-segment path ("/number/{...}") so it never collides with the
     * one-segment UUID route "/{orderId}". Lets the admin UI keep ORD-xxxx
     * URLs/breadcrumbs instead of exposing UUIDs.
     */
    @GetMapping("/number/{orderNumber}")
    public ResponseEntity<ApiResponse<OrderDto>> getOrderByNumber(@PathVariable String orderNumber) {
        log.debug("REST request to get order by number: {}", orderNumber);
        OrderDto order = adminOrderService.getOrderByNumber(orderNumber);
        return ResponseEntity.ok(ApiResponse.success(order));
    }

    /**
     * Get revenue breakdown by product category.
     */
    @GetMapping("/reports/revenue-by-category")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getRevenueByCategory(
            @RequestParam(defaultValue = "90d") String range
    ) {
        log.debug("REST request to get revenue by category, range={}", range);
        int rangeDays = parseRangeDays(range);
        List<Map<String, Object>> data = adminOrderService.getRevenueByCategory(rangeDays);
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    /**
     * Get top-selling products by quantity sold.
     */
    @GetMapping("/reports/top-products")
    public ResponseEntity<ApiResponse<List<TopProductDto>>> getTopProducts(
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(defaultValue = "30d") String range
    ) {
        log.debug("REST request to get top selling products, limit={}, range={}", limit, range);
        int rangeDays = parseRangeDays(range);
        List<TopProductDto> topProducts = adminOrderService.getTopSellingProducts(limit, rangeDays);
        return ResponseEntity.ok(ApiResponse.success(topProducts));
    }

    /**
     * Update order status (admin manual transition).
     * Validates allowed transitions: PROCESSING→SHIPPED→DELIVERED→COMPLETED.
     */
    @PatchMapping("/{orderId}/status")
    public ResponseEntity<ApiResponse<OrderDto>> updateOrderStatus(
            @PathVariable UUID orderId,
            @RequestBody Map<String, String> body
    ) {
        String statusStr = body.get("status");
        String note = body.getOrDefault("note", "Updated by admin");
        log.info("REST request to update order {} status to {}", orderId, statusStr);

        // Validate the status string explicitly. A raw valueOf() on an unknown
        // value (e.g. "CONFIRMED", a typo) throws IllegalArgumentException with
        // no handler → HTTP 500. Map it to a clean 400 BusinessException.
        Order.OrderStatus newStatus;
        try {
            newStatus = Order.OrderStatus.valueOf(
                    statusStr == null ? "" : statusStr.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Invalid order status: " + statusStr);
        }
        OrderDto order = adminOrderService.updateStatus(orderId, newStatus, note);
        return ResponseEntity.ok(ApiResponse.success(order, "Order status updated"));
    }

    /**
     * Cancel an order with full saga compensation (release inventory, etc.).
     * Admin can cancel any order regardless of ownership.
     */
    @PostMapping("/{orderId}/cancel")
    public ResponseEntity<ApiResponse<OrderDto>> cancelOrder(
            @PathVariable UUID orderId,
            @RequestParam(defaultValue = "Cancelled by admin") String reason) {
        log.info("REST request to admin-cancel order: {}", orderId);
        OrderDto order = adminOrderService.cancelOrder(orderId, reason);
        return ResponseEntity.ok(ApiResponse.success(order, "Order cancelled successfully"));
    }
}
