package com.ecommerce.order.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.Map;

/**
 * DTO for order statistics (Admin Dashboard).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderStatsDto {

    // Total counts
    private long totalOrders;
    private long pendingOrders;
    private long processingOrders;
    private long shippedOrders;
    private long completedOrders;
    private long cancelledOrders;

    // Revenue
    private BigDecimal totalRevenue;
    private BigDecimal todayRevenue;
    private BigDecimal weekRevenue;
    private BigDecimal monthRevenue;

    // Counts by time period
    private long todayOrders;
    private long weekOrders;
    private long monthOrders;

    // Status breakdown
    private Map<String, Long> ordersByStatus;

    // Average order value
    private BigDecimal averageOrderValue;

    // Change percentages (compared to previous period)
    private Double revenueChange;
    private Double ordersChange;
    private Double aovChange;
}
