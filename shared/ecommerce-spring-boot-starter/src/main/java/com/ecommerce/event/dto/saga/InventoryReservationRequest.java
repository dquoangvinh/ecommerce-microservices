package com.ecommerce.event.dto.saga;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Saga request: reserve inventory for an order item.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryReservationRequest implements Serializable {

    private String orderId;
    private String productId;
    private int quantity;

}
