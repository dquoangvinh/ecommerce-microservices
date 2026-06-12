package com.ecommerce.order.model.entity;

import com.ecommerce.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;

import java.util.UUID;

/**
 * Entity representing admin notes on an order.
 * Used for internal communication and tracking.
 */
@Entity
@Table(name = "order_notes", indexes = {
        @Index(name = "idx_order_notes_order_id", columnList = "order_id"),
        @Index(name = "idx_order_notes_author_id", columnList = "author_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class OrderNote extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Column(name = "author_id", nullable = false)
    private UUID authorId;

    @Column(name = "author_name", length = 100)
    private String authorName;

    @Column(name = "content", nullable = false, length = 2000)
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(name = "note_type", nullable = false)
    @Builder.Default
    private NoteType noteType = NoteType.GENERAL;

    @Column(name = "is_internal")
    @Builder.Default
    private boolean internal = true;

    /**
     * Types of order notes.
     */
    public enum NoteType {
        GENERAL,            // General admin note
        SHIPPING,           // Shipping-related note
        PAYMENT,            // Payment-related note
        CUSTOMER_SERVICE,   // Customer service interaction
        ISSUE,              // Problem or issue noted
        RESOLUTION          // Resolution of an issue
    }
}
