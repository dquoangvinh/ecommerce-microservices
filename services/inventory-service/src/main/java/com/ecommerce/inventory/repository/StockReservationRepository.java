package com.ecommerce.inventory.repository;

import com.ecommerce.inventory.model.entity.StockReservation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StockReservationRepository extends JpaRepository<StockReservation, UUID> {

    List<StockReservation> findByOrderId(UUID orderId);

    List<StockReservation> findByOrderIdAndStatus(UUID orderId, StockReservation.ReservationStatus status);

    Optional<StockReservation> findByOrderIdAndInventoryItemId(UUID orderId, UUID inventoryItemId);

    List<StockReservation> findByStatus(StockReservation.ReservationStatus status);

    @Query("SELECT r FROM StockReservation r WHERE r.status = 'PENDING' AND r.expiresAt < :now")
    List<StockReservation> findExpiredReservations(@Param("now") Instant now);

    @Query("SELECT r FROM StockReservation r WHERE r.inventoryItem.productId = :productId AND r.status = 'PENDING'")
    List<StockReservation> findPendingReservationsByProductId(@Param("productId") UUID productId);

    @Query("SELECT SUM(r.quantity) FROM StockReservation r WHERE r.inventoryItem.id = :inventoryItemId AND r.status = 'PENDING'")
    Integer getTotalPendingReservations(@Param("inventoryItemId") UUID inventoryItemId);

}
