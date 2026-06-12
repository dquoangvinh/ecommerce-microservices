package com.ecommerce.event.dto.saga;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Saga request: confirm inventory reservation (finalize).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryConfirmRequest implements Serializable {

    private String orderId;

}
