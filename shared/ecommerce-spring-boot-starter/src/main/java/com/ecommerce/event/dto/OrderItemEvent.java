package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderItemEvent implements Serializable {

    private String productId;
    private String productName;
    private String productSku;
    private int quantity;
    /** BigDecimal as string to avoid precision loss. */
    private String unitPrice;

}
