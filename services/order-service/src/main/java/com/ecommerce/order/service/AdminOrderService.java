package com.ecommerce.order.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.dto.OrderCompletedEvent;
import com.ecommerce.event.dto.OrderItemEvent;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.order.mapper.OrderMapper;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.repository.OrderRepository;
import com.ecommerce.order.saga.SagaStepExecutor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

/**
 * Service for admin order operations and statistics.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminOrderService {

    private final OrderRepository orderRepository;
    private final OrderMapper orderMapper;
    private final SagaStepExecutor stepExecutor;
    private final OutboxEventPublisher outboxEventPublisher;

    /**
     * Get a single order by ID (admin — no ownership check).
     */
    @Transactional(readOnly = true)
    public OrderDto getOrderById(UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        return orderMapper.toDto(order);
    }

    /**
     * Get a single order by its human-readable order number (admin — exact
     * match via repository equality, no ownership check). Lets the admin UI
     * resolve ORD-xxxx URLs without exposing UUIDs.
     */
    @Transactional(readOnly = true)
    public OrderDto getOrderByNumber(String orderNumber) {
        Order order = orderRepository.findByOrderNumber(orderNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "orderNumber", orderNumber));
        return orderMapper.toDto(order);
    }

    /**
     * Update order status (admin manual transition).
     * Allowed forward transitions: PROCESSING→SHIPPED→DELIVERED→COMPLETED.
     */
    @Transactional
    public OrderDto updateStatus(UUID orderId, Order.OrderStatus newStatus, String note) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));

        var current = order.getStatus();
        if (current == newStatus) {
            return orderMapper.toDto(order);
        }

        // Validate allowed transitions
        var allowed = java.util.Map.of(
                Order.OrderStatus.PROCESSING, java.util.Set.of(Order.OrderStatus.SHIPPED),
                Order.OrderStatus.SHIPPED, java.util.Set.of(Order.OrderStatus.DELIVERED),
                Order.OrderStatus.DELIVERED, java.util.Set.of(Order.OrderStatus.COMPLETED),
                Order.OrderStatus.PAID, java.util.Set.of(Order.OrderStatus.PROCESSING),
                Order.OrderStatus.INVENTORY_RESERVED, java.util.Set.of(Order.OrderStatus.PROCESSING)
        );

        var validNext = allowed.getOrDefault(current, java.util.Set.of());
        if (!validNext.contains(newStatus)) {
            throw new BusinessException(
                    String.format("Cannot transition from %s to %s", current, newStatus));
        }

        order.setStatus(newStatus);
        order.addStatusHistory(newStatus, note);

        if (newStatus == Order.OrderStatus.SHIPPED) {
            order.setShippedAt(Instant.now());
        } else if (newStatus == Order.OrderStatus.DELIVERED) {
            order.setDeliveredAt(Instant.now());
        } else if (newStatus == Order.OrderStatus.COMPLETED) {
            // Publish order.completed so product-service persists the verified
            // purchase (PurchaseRecord) — the SAME event the customer status
            // path (OrderService.updateOrderStatus) emits. Without this,
            // admin-completed orders never produced a PurchaseRecord, so
            // customers could never review products they legitimately bought
            // ("Bạn cần mua sản phẩm này trước khi đánh giá" / PURCHASE_REQUIRED).
            // Outbox insert participates in this @Transactional with the save.
            List<OrderItemEvent> itemEvents = order.getItems().stream()
                    .map(item -> OrderItemEvent.builder()
                            .productId(item.getProductId().toString())
                            .productName(item.getProductName())
                            .productSku(item.getProductSku())
                            .quantity(item.getQuantity())
                            .unitPrice(item.getUnitPrice().toPlainString())
                            .build())
                    .toList();
            OrderCompletedEvent event = OrderCompletedEvent.builder()
                    .metadata(EventMetadataBuilder.build("OrderCompletedEvent", "order-service"))
                    .orderId(order.getId().toString())
                    .orderNumber(order.getOrderNumber())
                    .userId(order.getUserId().toString())
                    .totalAmount(order.getTotalAmount().toPlainString())
                    .completedAt(Instant.now())
                    .items(itemEvents)
                    .build();
            outboxEventPublisher.publish(EventTopics.ORDER_COMPLETED, order.getId().toString(), event);
        }

        orderRepository.save(order);
        log.info("Admin updated order {} status: {} → {}", orderId, current, newStatus);
        return orderMapper.toDto(order);
    }

    /**
     * Cancel an order with full saga compensation (admin — no ownership check).
     * Unlike OrderService.cancelOrder(), this does not verify userId ownership.
     */
    @Transactional
    public OrderDto cancelOrder(UUID orderId, String reason) {
        log.info("Admin cancelling order: {} - Reason: {}", orderId, reason);

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));

        if (!canBeCancelled(order.getStatus())) {
            throw new BusinessException("Order cannot be cancelled in status: " + order.getStatus());
        }

        stepExecutor.compensate(orderId, reason);

        order = orderRepository.findById(orderId).orElseThrow();
        return orderMapper.toDto(order);
    }

    private boolean canBeCancelled(Order.OrderStatus status) {
        return status == Order.OrderStatus.PENDING
                || status == Order.OrderStatus.PAYMENT_PENDING
                || status == Order.OrderStatus.PAID
                || status == Order.OrderStatus.INVENTORY_RESERVED
                || status == Order.OrderStatus.PROCESSING;
    }

    /**
     * Get order statistics for admin dashboard.
     *
     * @param rangeDays Number of days for the comparison period (e.g., 7, 30, 90)
     */
    @Transactional(readOnly = true)
    public OrderStatsDto getOrderStats(int rangeDays) {
        log.debug("Fetching order statistics, rangeDays={}", rangeDays);

        Instant now = Instant.now();
        Instant startOfToday = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant startOfWeek = LocalDate.now().minusDays(7).atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant startOfMonth = LocalDate.now().minusDays(30).atStartOfDay(ZoneId.systemDefault()).toInstant();

        // Current period boundaries
        Instant currentPeriodStart = LocalDate.now().minusDays(rangeDays)
                .atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant previousPeriodStart = LocalDate.now().minusDays(rangeDays * 2L)
                .atStartOfDay(ZoneId.systemDefault()).toInstant();

        // Count by status
        long totalOrders = orderRepository.countAllOrders();
        long pendingOrders = orderRepository.countByStatus(Order.OrderStatus.PENDING);
        long processingOrders = orderRepository.countByStatus(Order.OrderStatus.PROCESSING);
        long shippedOrders = orderRepository.countByStatus(Order.OrderStatus.SHIPPED);
        long completedOrders = orderRepository.countByStatus(Order.OrderStatus.COMPLETED);
        long cancelledOrders = orderRepository.countByStatus(Order.OrderStatus.CANCELLED);

        // Revenue
        BigDecimal totalRevenue = orderRepository.getTotalRevenue();
        BigDecimal todayRevenue = orderRepository.getRevenueSince(startOfToday);
        BigDecimal weekRevenue = orderRepository.getRevenueSince(startOfWeek);
        BigDecimal monthRevenue = orderRepository.getRevenueSince(startOfMonth);

        // Orders by time period
        long todayOrders = orderRepository.countOrdersSince(startOfToday);
        long weekOrders = orderRepository.countOrdersSince(startOfWeek);
        long monthOrders = orderRepository.countOrdersSince(startOfMonth);

        // Status breakdown map
        Map<String, Long> ordersByStatus = new HashMap<>();
        for (Order.OrderStatus status : Order.OrderStatus.values()) {
            ordersByStatus.put(status.name(), orderRepository.countByStatus(status));
        }

        // Average order value
        BigDecimal averageOrderValue = orderRepository.getAverageOrderValue();

        // Change percentages: current period vs previous period
        BigDecimal currentPeriodRevenue = orderRepository.getRevenueBetween(currentPeriodStart, now);
        BigDecimal previousPeriodRevenue = orderRepository.getRevenueBetween(previousPeriodStart, currentPeriodStart);
        Double revenueChange = calculatePercentChange(previousPeriodRevenue, currentPeriodRevenue);

        long currentPeriodOrders = orderRepository.countOrdersBetween(currentPeriodStart, now);
        long previousPeriodOrders = orderRepository.countOrdersBetween(previousPeriodStart, currentPeriodStart);
        Double ordersChange = calculatePercentChange(
                BigDecimal.valueOf(previousPeriodOrders), BigDecimal.valueOf(currentPeriodOrders));

        BigDecimal currentAov = currentPeriodOrders > 0
                ? currentPeriodRevenue.divide(BigDecimal.valueOf(currentPeriodOrders), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        BigDecimal previousAov = previousPeriodOrders > 0
                ? previousPeriodRevenue.divide(BigDecimal.valueOf(previousPeriodOrders), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        Double aovChange = calculatePercentChange(previousAov, currentAov);

        return OrderStatsDto.builder()
                .totalOrders(totalOrders)
                .pendingOrders(pendingOrders)
                .processingOrders(processingOrders)
                .shippedOrders(shippedOrders)
                .completedOrders(completedOrders)
                .cancelledOrders(cancelledOrders)
                .totalRevenue(totalRevenue)
                .todayRevenue(todayRevenue)
                .weekRevenue(weekRevenue)
                .monthRevenue(monthRevenue)
                .todayOrders(todayOrders)
                .weekOrders(weekOrders)
                .monthOrders(monthOrders)
                .ordersByStatus(ordersByStatus)
                .averageOrderValue(averageOrderValue)
                .revenueChange(revenueChange)
                .ordersChange(ordersChange)
                .aovChange(aovChange)
                .build();
    }

    /**
     * Get revenue report for a date range.
     *
     * @param startDate Start date
     * @param endDate End date
     * @param period Period type: DAILY, WEEKLY, MONTHLY
     */
    @Transactional(readOnly = true)
    public RevenueReportDto getRevenueReport(LocalDate startDate, LocalDate endDate, String period) {
        log.debug("Fetching revenue report: {} to {}, period={}", startDate, endDate, period);

        Instant startInstant = startDate.atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant endInstant = endDate.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();

        // Get daily data
        List<Object[]> dailyData = orderRepository.getDailyRevenueReport(startInstant, endInstant);

        // Calculate totals
        BigDecimal totalRevenue = orderRepository.getRevenueBetween(startInstant, endInstant);
        long totalOrders = orderRepository.countOrdersSince(startInstant);

        // Build data points
        List<RevenueReportDto.RevenueDataPoint> dataPoints = new ArrayList<>();
        for (Object[] row : dailyData) {
            LocalDate date = (row[0] instanceof java.sql.Date sqlDate)
                    ? sqlDate.toLocalDate()
                    : (LocalDate) row[0];
            BigDecimal revenue = (BigDecimal) row[1];
            long orderCount = ((Number) row[2]).longValue();

            dataPoints.add(RevenueReportDto.RevenueDataPoint.builder()
                    .label(date.toString())
                    .date(date)
                    .revenue(revenue)
                    .orderCount(orderCount)
                    .build());
        }

        // Calculate average order value
        BigDecimal averageOrderValue = totalOrders > 0
                ? totalRevenue.divide(BigDecimal.valueOf(totalOrders), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        // Previous period comparison
        long daysDiff = ChronoUnit.DAYS.between(startDate, endDate);
        LocalDate prevStartDate = startDate.minusDays(daysDiff + 1);
        LocalDate prevEndDate = startDate.minusDays(1);
        Instant prevStartInstant = prevStartDate.atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant prevEndInstant = prevEndDate.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();

        BigDecimal previousPeriodRevenue = orderRepository.getRevenueBetween(prevStartInstant, prevEndInstant);
        Double revenueChangePercent = calculatePercentChange(previousPeriodRevenue, totalRevenue);

        return RevenueReportDto.builder()
                .startDate(startDate)
                .endDate(endDate)
                .period(period != null ? period : "DAILY")
                .totalRevenue(totalRevenue)
                .totalOrders(totalOrders)
                .averageOrderValue(averageOrderValue)
                .dataPoints(dataPoints)
                .previousPeriodRevenue(previousPeriodRevenue)
                .revenueChangePercent(revenueChangePercent)
                .build();
    }

    /**
     * Get orders with advanced filters.
     */
    @Transactional(readOnly = true)
    public Page<OrderDto> getOrdersWithFilters(
            Order.OrderStatus status,
            LocalDate startDate,
            LocalDate endDate,
            UUID userId,
            BigDecimal minAmount,
            BigDecimal maxAmount,
            String orderNumber,
            Pageable pageable
    ) {
        log.debug("Fetching orders with filters: status={}, userId={}, orderNumber={}", status, userId, orderNumber);

        Instant startInstant = startDate != null
                ? startDate.atStartOfDay(ZoneId.systemDefault()).toInstant()
                : null;
        Instant endInstant = endDate != null
                ? endDate.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant()
                : null;

        Specification<Order> spec = buildOrderFilterSpec(status, startInstant, endInstant, userId, minAmount, maxAmount, orderNumber);
        Page<Order> orders = orderRepository.findAll(spec, pageable);

        return orders.map(orderMapper::toDto);
    }

    /**
     * Build a JPA Specification for order filtering.
     * Uses CriteriaBuilder predicates to avoid PostgreSQL null parameter type issues.
     */
    private Specification<Order> buildOrderFilterSpec(
            Order.OrderStatus status, Instant startDate, Instant endDate,
            UUID userId, BigDecimal minAmount, BigDecimal maxAmount, String orderNumber) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) predicates.add(cb.equal(root.get("status"), status));
            if (startDate != null) predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), startDate));
            if (endDate != null) predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), endDate));
            if (userId != null) predicates.add(cb.equal(root.get("userId"), userId));
            if (minAmount != null) predicates.add(cb.greaterThanOrEqualTo(root.get("totalAmount"), minAmount));
            if (maxAmount != null) predicates.add(cb.lessThanOrEqualTo(root.get("totalAmount"), maxAmount));
            if (orderNumber != null && !orderNumber.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("orderNumber")), "%" + orderNumber.trim().toLowerCase() + "%"));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * Calculate percentage change between two values.
     */
    /**
     * Get revenue breakdown by product category (denormalized in order_items).
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getRevenueByCategory(int rangeDays) {
        Instant since = Instant.now().minus(rangeDays, ChronoUnit.DAYS);
        List<Order> paidOrders = orderRepository.findAll((root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), since));
            predicates.add(root.get("status").in(
                    Order.OrderStatus.PAID,
                    Order.OrderStatus.PROCESSING,
                    Order.OrderStatus.SHIPPED,
                    Order.OrderStatus.DELIVERED,
                    Order.OrderStatus.COMPLETED
            ));
            return cb.and(predicates.toArray(new Predicate[0]));
        });

        Map<String, BigDecimal> categoryRevenue = new HashMap<>();
        for (Order order : paidOrders) {
            for (var item : order.getItems()) {
                String category = item.getCategoryName() != null ? item.getCategoryName() : "Khác";
                categoryRevenue.merge(category,
                        item.getUnitPrice().multiply(BigDecimal.valueOf(item.getQuantity())),
                        BigDecimal::add);
            }
        }

        return categoryRevenue.entrySet().stream()
                .sorted((a, b) -> b.getValue().compareTo(a.getValue()))
                .map(e -> Map.<String, Object>of("category", e.getKey(), "revenue", e.getValue()))
                .toList();
    }

    /**
     * Get top-selling products by quantity within a date range.
     */
    @Transactional(readOnly = true)
    public List<TopProductDto> getTopSellingProducts(int limit, int rangeDays) {
        Instant since = Instant.now().minus(rangeDays, ChronoUnit.DAYS);
        List<Order> completedOrders = orderRepository.findAll((root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), since));
            predicates.add(root.get("status").in(
                    Order.OrderStatus.PAID,
                    Order.OrderStatus.PROCESSING,
                    Order.OrderStatus.SHIPPED,
                    Order.OrderStatus.DELIVERED,
                    Order.OrderStatus.COMPLETED
            ));
            return cb.and(predicates.toArray(new Predicate[0]));
        });

        // Aggregate by product
        Map<String, TopProductDto> productMap = new HashMap<>();
        for (Order order : completedOrders) {
            for (var item : order.getItems()) {
                String pid = item.getProductId().toString();
                TopProductDto dto = productMap.computeIfAbsent(pid, k ->
                        TopProductDto.builder()
                                .productId(pid)
                                .productName(item.getProductName())
                                .productSku(item.getProductSku())
                                .quantitySold(0)
                                .totalRevenue(BigDecimal.ZERO)
                                .build()
                );
                dto.setQuantitySold(dto.getQuantitySold() + item.getQuantity());
                dto.setTotalRevenue(dto.getTotalRevenue().add(
                        item.getUnitPrice().multiply(BigDecimal.valueOf(item.getQuantity()))
                ));
            }
        }

        return productMap.values().stream()
                .sorted((a, b) -> Long.compare(b.getQuantitySold(), a.getQuantitySold()))
                .limit(limit)
                .toList();
    }

    private Double calculatePercentChange(BigDecimal previous, BigDecimal current) {
        if (previous == null || previous.compareTo(BigDecimal.ZERO) == 0) {
            return current != null && current.compareTo(BigDecimal.ZERO) > 0 ? 100.0 : 0.0;
        }
        BigDecimal change = current.subtract(previous);
        return change.multiply(BigDecimal.valueOf(100))
                .divide(previous, 2, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
