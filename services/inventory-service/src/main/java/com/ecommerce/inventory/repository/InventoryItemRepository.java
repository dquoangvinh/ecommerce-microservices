package com.ecommerce.inventory.repository;

import com.ecommerce.inventory.model.entity.InventoryItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface InventoryItemRepository extends JpaRepository<InventoryItem, UUID>, JpaSpecificationExecutor<InventoryItem> {

    @Query("SELECT COUNT(i) FROM InventoryItem i WHERE (:warehouseId IS NULL OR i.warehouseId = :warehouseId)")
    long countByWarehouseFilter(@Param("warehouseId") UUID warehouseId);

    @Query("SELECT COUNT(i) FROM InventoryItem i WHERE i.status = :status AND (:warehouseId IS NULL OR i.warehouseId = :warehouseId)")
    long countByStatusAndWarehouseFilter(@Param("status") InventoryItem.InventoryStatus status, @Param("warehouseId") UUID warehouseId);

    @Query("SELECT COALESCE(SUM(i.quantityOnHand), 0) FROM InventoryItem i WHERE (:warehouseId IS NULL OR i.warehouseId = :warehouseId)")
    long sumQuantityOnHandByWarehouseFilter(@Param("warehouseId") UUID warehouseId);

    @Query("SELECT COALESCE(SUM(i.quantityReserved), 0) FROM InventoryItem i WHERE (:warehouseId IS NULL OR i.warehouseId = :warehouseId)")
    long sumQuantityReservedByWarehouseFilter(@Param("warehouseId") UUID warehouseId);

    @Query("SELECT COALESCE(SUM(i.quantityAvailable), 0) FROM InventoryItem i WHERE (:warehouseId IS NULL OR i.warehouseId = :warehouseId)")
    long sumQuantityAvailableByWarehouseFilter(@Param("warehouseId") UUID warehouseId);

    List<InventoryItem> findByProductId(UUID productId);

    List<InventoryItem> findByProductIdIn(List<UUID> productIds);

    /** Batch of rows still needing the CQRS product-name cache populated. */
    @Query("SELECT i FROM InventoryItem i WHERE i.productName IS NULL ORDER BY i.createdAt ASC LIMIT 100")
    List<InventoryItem> findTop100ByProductNameIsNull();

    Optional<InventoryItem> findByProductIdAndWarehouseId(UUID productId, UUID warehouseId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM InventoryItem i WHERE i.productId = :productId AND i.warehouseId = :warehouseId")
    Optional<InventoryItem> findByProductIdAndWarehouseIdWithLock(
            @Param("productId") UUID productId,
            @Param("warehouseId") UUID warehouseId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM InventoryItem i WHERE i.id = :id")
    Optional<InventoryItem> findByIdWithLock(@Param("id") UUID id);

    List<InventoryItem> findByWarehouseId(UUID warehouseId);

    Optional<InventoryItem> findBySku(String sku);

    List<InventoryItem> findByStatus(InventoryItem.InventoryStatus status);

    @Query("SELECT i FROM InventoryItem i WHERE i.quantityAvailable <= i.reorderPoint AND i.reorderPoint IS NOT NULL")
    List<InventoryItem> findItemsNeedingReorder();

    @Query("SELECT i FROM InventoryItem i WHERE i.status = 'LOW_STOCK' OR i.status = 'OUT_OF_STOCK'")
    List<InventoryItem> findLowStockItems();

    @Query("SELECT SUM(i.quantityAvailable) FROM InventoryItem i WHERE i.productId = :productId")
    Integer getTotalAvailableQuantity(@Param("productId") UUID productId);

    @Query("SELECT SUM(i.quantityReserved) FROM InventoryItem i WHERE i.productId = :productId")
    Integer getTotalReservedQuantity(@Param("productId") UUID productId);

    @Query("SELECT i FROM InventoryItem i WHERE i.productId = :productId AND i.quantityAvailable >= :quantity ORDER BY i.warehouseId")
    List<InventoryItem> findAvailableInventoryForProduct(
            @Param("productId") UUID productId,
            @Param("quantity") int quantity
    );

}
