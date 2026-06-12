package com.ecommerce.order.repository;

import com.ecommerce.order.model.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, UUID>, JpaSpecificationExecutor<Order> {

    Optional<Order> findByOrderNumber(String orderNumber);

    Page<Order> findByUserId(UUID userId, Pageable pageable);

    Page<Order> findByUserIdAndStatus(UUID userId, Order.OrderStatus status, Pageable pageable);

    Page<Order> findByStatus(Order.OrderStatus status, Pageable pageable);

    List<Order> findByStatusIn(List<Order.OrderStatus> statuses);

    @Query("SELECT o FROM Order o WHERE o.createdAt BETWEEN :startDate AND :endDate")
    Page<Order> findByDateRange(
            @Param("startDate") Instant startDate,
            @Param("endDate") Instant endDate,
            Pageable pageable
    );

    @Query("SELECT COUNT(o) FROM Order o WHERE o.userId = :userId AND o.status = 'COMPLETED'")
    long countCompletedOrdersByUser(@Param("userId") UUID userId);

    @Query("SELECT SUM(o.totalAmount) FROM Order o WHERE o.userId = :userId AND o.status = 'COMPLETED'")
    java.math.BigDecimal getTotalSpentByUser(@Param("userId") UUID userId);

    @Query("SELECT o FROM Order o WHERE o.status = 'PENDING' AND o.createdAt < :cutoffTime")
    List<Order> findStaleOrders(@Param("cutoffTime") Instant cutoffTime);

    @Query("SELECT o.status, COUNT(o) FROM Order o WHERE o.createdAt BETWEEN :startDate AND :endDate GROUP BY o.status")
    List<Object[]> getOrderCountByStatus(
            @Param("startDate") Instant startDate,
            @Param("endDate") Instant endDate
    );

    boolean existsByOrderNumber(String orderNumber);

    /**
     * Get next order sequence number from database sequence.
     * This ensures thread-safe, unique order number generation.
     */
    @Query(value = "SELECT nextval('order_number_seq')", nativeQuery = true)
    Long getNextOrderSequence();

    /**
     * Idempotently advance {@code order_number_seq} to at least the maximum
     * numeric order_number already in the table, so generated numbers never
     * collide with bulk-seeded / imported orders (whose explicit order_number
     * values do not advance the sequence). GREATEST moves the sequence forward
     * only — never backward — so it is safe to run on every startup.
     */
    @Query(value = "SELECT setval('order_number_seq', GREATEST("
            + "(SELECT last_value FROM order_number_seq), "
            + "COALESCE((SELECT MAX((regexp_replace(order_number, '[^0-9]', '', 'g'))::bigint) "
            + "FROM orders WHERE order_number ~ '^ORD-'), 0)))", nativeQuery = true)
    Long resyncOrderNumberSequence();

    // ==================== Admin Stats Queries ====================

    /**
     * Count orders by status.
     */
    long countByStatus(Order.OrderStatus status);

    /**
     * Count orders created after a specific time.
     */
    @Query("SELECT COUNT(o) FROM Order o WHERE o.createdAt >= :since")
    long countOrdersSince(@Param("since") Instant since);

    /**
     * Count orders by status created after a specific time.
     */
    @Query("SELECT COUNT(o) FROM Order o WHERE o.status = :status AND o.createdAt >= :since")
    long countByStatusSince(@Param("status") Order.OrderStatus status, @Param("since") Instant since);

    /**
     * Get total revenue (sum of totalAmount) for paid orders (all statuses after payment).
     */
    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.status IN ('PAID','PROCESSING','SHIPPED','DELIVERED','COMPLETED')")
    BigDecimal getTotalRevenue();

    /**
     * Get revenue since a specific time.
     */
    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.status IN ('PAID','PROCESSING','SHIPPED','DELIVERED','COMPLETED') AND o.createdAt >= :since")
    BigDecimal getRevenueSince(@Param("since") Instant since);

    /**
     * Get revenue between dates.
     */
    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.status IN ('PAID','PROCESSING','SHIPPED','DELIVERED','COMPLETED') AND o.createdAt BETWEEN :startDate AND :endDate")
    BigDecimal getRevenueBetween(@Param("startDate") Instant startDate, @Param("endDate") Instant endDate);

    /**
     * Get daily revenue report.
     */
    @Query(value = "SELECT DATE(o.created_at) as date, " +
            "COALESCE(SUM(o.total_amount), 0) as revenue, " +
            "COUNT(o.id) as order_count " +
            "FROM orders o " +
            "WHERE o.status IN ('PAID','PROCESSING','SHIPPED','DELIVERED','COMPLETED') AND o.created_at BETWEEN :startDate AND :endDate " +
            "GROUP BY DATE(o.created_at) " +
            "ORDER BY date ASC", nativeQuery = true)
    List<Object[]> getDailyRevenueReport(@Param("startDate") Instant startDate, @Param("endDate") Instant endDate);

    /**
     * Count orders between two dates.
     */
    @Query("SELECT COUNT(o) FROM Order o WHERE o.createdAt >= :startDate AND o.createdAt < :endDate")
    long countOrdersBetween(@Param("startDate") Instant startDate, @Param("endDate") Instant endDate);

    /**
     * Get average order value for completed orders.
     */
    @Query("SELECT COALESCE(AVG(o.totalAmount), 0) FROM Order o WHERE o.status = 'COMPLETED'")
    BigDecimal getAverageOrderValue();

    /**
     * Count all orders (for stats).
     */
    @Query("SELECT COUNT(o) FROM Order o")
    long countAllOrders();

    // findOrdersForExport: removed JPQL (same PostgreSQL null param type issue)
    // Use JpaSpecificationExecutor.findAll(Specification, Sort) instead

}
