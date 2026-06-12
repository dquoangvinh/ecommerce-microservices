package com.ecommerce.order.saga;

import com.ecommerce.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.ecommerce.order.model.entity.Order;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "saga_instances")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class OrderSagaState extends BaseEntity {

    /**
     * Factory method — creates initial saga state from an Order.
     * Follows DDD Factory Pattern: the entity itself knows how to initialize,
     * keeping the orchestrator free from construction details.
     */
    public static OrderSagaState createFrom(Order order) {
        return OrderSagaState.builder()
                .orderId(order.getId())
                .orderNumber(order.getOrderNumber())
                .userId(order.getUserId())
                .currentStep(SagaStep.STARTED)
                .status(SagaStatus.IN_PROGRESS)
                .inventoryReserved(false)
                .paymentProcessed(false)
                .expectedItemCount(order.getItems().size())
                .reservedProductIds(new HashSet<>())
                .refundConfirmed(false)
                .inventoryReleaseConfirmed(false)
                .retryCount(0)
                .build();
    }

    @Column(name = "order_id", nullable = false, unique = true)
    private UUID orderId;

    @Column(name = "order_number", nullable = false, length = 50)
    private String orderNumber;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_step", nullable = false, length = 30)
    private SagaStep currentStep;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private SagaStatus status;

    @Column(name = "failure_reason", columnDefinition = "text")
    private String failureReason;

    @Column(name = "inventory_reserved", nullable = false)
    private boolean inventoryReserved;

    @Column(name = "payment_processed", nullable = false)
    private boolean paymentProcessed;

    @Column(name = "expected_item_count", nullable = false)
    private int expectedItemCount;

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "reserved_product_ids", columnDefinition = "jsonb")
    private Set<String> reservedProductIds = new HashSet<>();

    @Column(name = "refund_confirmed", nullable = false)
    private boolean refundConfirmed;

    @Column(name = "inventory_release_confirmed", nullable = false)
    private boolean inventoryReleaseConfirmed;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    /**
     * Check if all expected inventory items have been reserved.
     */
    public boolean allItemsReserved() {
        return reservedProductIds != null && reservedProductIds.size() >= expectedItemCount;
    }

    /**
     * Check if all compensation steps have been acknowledged.
     */
    public boolean allCompensationsConfirmed() {
        boolean refundOk = !paymentProcessed || refundConfirmed;
        boolean releaseOk = !inventoryReserved || inventoryReleaseConfirmed;
        return refundOk && releaseOk;
    }

    public enum SagaStep {
        STARTED,
        INVENTORY_RESERVING,
        INVENTORY_RESERVED,
        PAYMENT_PROCESSING,
        PAYMENT_PROCESSED,
        COMPLETED,
        COMPENSATING,
        COMPENSATED,
        FAILED
    }

    public enum SagaStatus {
        IN_PROGRESS,
        COMPLETED,
        FAILED,
        COMPENSATING,
        COMPENSATED
    }

}
