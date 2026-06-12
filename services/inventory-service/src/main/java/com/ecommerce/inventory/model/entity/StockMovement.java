package com.ecommerce.inventory.model.entity;

import com.ecommerce.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.util.UUID;

@Entity
@Table(name = "stock_movements", indexes = {
        @Index(name = "idx_movement_type", columnList = "movement_type"),
        @Index(name = "idx_movement_reference_id", columnList = "reference_id"),
        @Index(name = "idx_movement_created_at", columnList = "created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class StockMovement extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inventory_item_id", nullable = false)
    private InventoryItem inventoryItem;

    @Enumerated(EnumType.STRING)
    @Column(name = "movement_type", nullable = false)
    private MovementType movementType;

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "quantity_before", nullable = false)
    private Integer quantityBefore;

    @Column(name = "quantity_after", nullable = false)
    private Integer quantityAfter;

    @Column(name = "reference_id")
    private UUID referenceId;

    @Column(name = "reference_type", length = 50)
    private String referenceType;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "performed_by")
    private UUID performedBy;

    public enum MovementType {
        STOCK_IN,           // Receiving new stock
        STOCK_OUT,          // Shipping orders
        ADJUSTMENT_PLUS,    // Manual adjustment increase
        ADJUSTMENT_MINUS,   // Manual adjustment decrease
        TRANSFER_IN,        // Transfer from another warehouse
        TRANSFER_OUT,       // Transfer to another warehouse
        RETURN,             // Customer returns
        DAMAGED,            // Damaged goods write-off
        EXPIRED,            // Expired goods write-off
        RESERVED,           // Stock reserved for order
        RELEASED            // Reserved stock released
    }

}
