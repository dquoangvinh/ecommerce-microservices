package com.ecommerce.inventory.model.entity;

import com.ecommerce.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Soft-delete filter ({@link SQLRestriction}) auto-applies {@code is_deleted = false}
 * to every JPA query — saga reservations, admin search, CQRS read queries. Rows
 * soft-deleted by {@code ProductCacheBackfillRunner} (when source product is
 * missing in product-service) become invisible without touching call sites.
 * Reconciliation Pattern (Richardson 2024) — polling-based convergence as
 * defense-in-depth against missed {@code product.deleted} events.
 */
@Entity
@Table(name = "inventory_items", indexes = {
        @Index(name = "idx_inventory_product_id", columnList = "product_id"),
        @Index(name = "idx_inventory_sku", columnList = "sku"),
        @Index(name = "idx_inventory_warehouse_id", columnList = "warehouse_id")
})
@SQLRestriction("is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class InventoryItem extends BaseEntity {

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(name = "sku", length = 50)
    private String sku;

    /**
     * Cached product name — denormalized from product-service via Kafka event
     * replication ({@code product.created} / {@code product.updated}). Enables
     * admin search by name without a cross-service join. Eventual consistency:
     * updates lag the authoritative product-service by Kafka latency (typically
     * < 1s). CQRS read model pattern — see Magento MSI, Medusa v2, Alibaba DDD.
     */
    @Column(name = "product_name", length = 500)
    private String productName;

    /**
     * Cached category name — same denormalization pattern as productName.
     */
    @Column(name = "category_name", length = 255)
    private String categoryName;

    @Column(name = "warehouse_id", nullable = false)
    private UUID warehouseId;

    @Column(name = "quantity_available", nullable = false)
    private Integer quantityAvailable;

    @Column(name = "quantity_reserved", nullable = false)
    @Builder.Default
    private Integer quantityReserved = 0;

    @Column(name = "quantity_on_hand", nullable = false)
    private Integer quantityOnHand;

    @Column(name = "reorder_point")
    private Integer reorderPoint;

    @Column(name = "reorder_quantity")
    private Integer reorderQuantity;

    @Column(name = "low_stock_threshold")
    private Integer lowStockThreshold;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private InventoryStatus status = InventoryStatus.IN_STOCK;

    @OneToMany(mappedBy = "inventoryItem", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<StockReservation> reservations = new ArrayList<>();

    @OneToMany(mappedBy = "inventoryItem", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<StockMovement> movements = new ArrayList<>();

    public enum InventoryStatus {
        IN_STOCK,
        LOW_STOCK,
        OUT_OF_STOCK,
        DISCONTINUED
    }

    public void updateStatus() {
        if (quantityAvailable <= 0) {
            this.status = InventoryStatus.OUT_OF_STOCK;
        } else if (lowStockThreshold != null && quantityAvailable <= lowStockThreshold) {
            this.status = InventoryStatus.LOW_STOCK;
        } else {
            this.status = InventoryStatus.IN_STOCK;
        }
    }

    public boolean canReserve(int quantity) {
        return quantityAvailable >= quantity;
    }

    public void reserve(int quantity) {
        if (!canReserve(quantity)) {
            throw new IllegalStateException("Insufficient stock to reserve");
        }
        this.quantityAvailable -= quantity;
        this.quantityReserved += quantity;
        updateStatus();
    }

    public void releaseReservation(int quantity) {
        this.quantityReserved -= quantity;
        this.quantityAvailable += quantity;
        updateStatus();
    }

    public void confirmReservation(int quantity) {
        this.quantityReserved -= quantity;
        this.quantityOnHand -= quantity;
        updateStatus();
    }

}
