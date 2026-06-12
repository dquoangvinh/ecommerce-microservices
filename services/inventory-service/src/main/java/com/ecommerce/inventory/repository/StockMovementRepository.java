package com.ecommerce.inventory.repository;

import com.ecommerce.inventory.model.entity.StockMovement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface StockMovementRepository extends JpaRepository<StockMovement, UUID> {

    Page<StockMovement> findByInventoryItemIdOrderByCreatedAtDesc(UUID inventoryItemId, Pageable pageable);

    List<StockMovement> findByReferenceId(UUID referenceId);

    Page<StockMovement> findByMovementType(StockMovement.MovementType movementType, Pageable pageable);

    @Query("SELECT m FROM StockMovement m WHERE m.inventoryItem.productId = :productId ORDER BY m.createdAt DESC")
    Page<StockMovement> findByProductId(@Param("productId") UUID productId, Pageable pageable);

    @Query("SELECT m FROM StockMovement m WHERE m.createdAt BETWEEN :startDate AND :endDate ORDER BY m.createdAt DESC")
    Page<StockMovement> findByDateRange(
            @Param("startDate") Instant startDate,
            @Param("endDate") Instant endDate,
            Pageable pageable
    );

    @Query("SELECT m.movementType, SUM(m.quantity) FROM StockMovement m " +
            "WHERE m.inventoryItem.id = :inventoryItemId " +
            "AND m.createdAt BETWEEN :startDate AND :endDate " +
            "GROUP BY m.movementType")
    List<Object[]> getMovementSummary(
            @Param("inventoryItemId") UUID inventoryItemId,
            @Param("startDate") Instant startDate,
            @Param("endDate") Instant endDate
    );

}
