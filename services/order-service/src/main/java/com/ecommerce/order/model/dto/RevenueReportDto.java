package com.ecommerce.order.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * DTO for revenue reports (Admin Dashboard).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RevenueReportDto {

    private LocalDate startDate;
    private LocalDate endDate;
    private String period; // DAILY, WEEKLY, MONTHLY

    private BigDecimal totalRevenue;
    private long totalOrders;
    private BigDecimal averageOrderValue;

    private List<RevenueDataPoint> dataPoints;

    // Comparison with previous period
    private BigDecimal previousPeriodRevenue;
    private Double revenueChangePercent;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RevenueDataPoint {
        private String label; // Date or period label
        private LocalDate date;
        private BigDecimal revenue;
        private long orderCount;
    }
}
