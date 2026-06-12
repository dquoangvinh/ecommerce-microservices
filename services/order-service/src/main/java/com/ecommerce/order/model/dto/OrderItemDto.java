package com.ecommerce.order.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderItemDto {

    private UUID id;
    private UUID productId;
    private String productName;

    @JsonProperty("sku")
    private String productSku;

    @JsonProperty("productImage")
    private String productImageUrl;

    private Integer quantity;

    @JsonProperty("price")
    private BigDecimal unitPrice;

    private BigDecimal discountAmount;

    @JsonProperty("total")
    private BigDecimal subtotal;

}
