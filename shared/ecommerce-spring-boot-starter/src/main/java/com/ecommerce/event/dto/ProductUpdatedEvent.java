package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Published when a product is updated.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductUpdatedEvent implements Serializable {

    private EventMetadata metadata;
    private String productId;
    private String name;
    private String sku;
    /** BigDecimal as string. */
    private String price;
    private String status;
    private String description;
    private String categoryId;
    private String categoryName;
    private String brand;
    private java.util.List<String> tags;

}
