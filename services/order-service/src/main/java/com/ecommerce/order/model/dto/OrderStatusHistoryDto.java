package com.ecommerce.order.model.dto;

import com.ecommerce.order.model.entity.Order;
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
public class OrderStatusHistoryDto {

    private UUID id;
    private Order.OrderStatus previousStatus;
    private Order.OrderStatus newStatus;
    private String comment;
    private Instant createdAt;

}
