package com.ecommerce.order.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopProductDto {
    private String productId;
    private String productName;
    private String productSku;
    private long quantitySold;
    private BigDecimal totalRevenue;
}
