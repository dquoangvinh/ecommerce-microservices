package com.ecommerce.inventory.model.dto;

import com.ecommerce.inventory.model.entity.StockReservation;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockReservationDto {

    private UUID id;
    private UUID inventoryItemId;
    private UUID productId;
    private UUID orderId;
    private Integer quantity;
    private StockReservation.ReservationStatus status;
    private Instant expiresAt;
    private Instant confirmedAt;
    private Instant releasedAt;
    private String reason;
    private Instant createdAt;

}
