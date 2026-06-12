package com.ecommerce.order.repository;

import com.ecommerce.order.model.entity.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OrderItemRepository extends JpaRepository<OrderItem, UUID> {

    List<OrderItem> findByOrderId(UUID orderId);

    @Query("SELECT oi FROM OrderItem oi WHERE oi.productId = :productId")
    List<OrderItem> findByProductId(@Param("productId") UUID productId);

    @Query("SELECT oi.productId, SUM(oi.quantity) FROM OrderItem oi " +
            "JOIN oi.order o WHERE o.status = 'COMPLETED' " +
            "GROUP BY oi.productId ORDER BY SUM(oi.quantity) DESC")
    List<Object[]> findBestSellingProducts();

}
