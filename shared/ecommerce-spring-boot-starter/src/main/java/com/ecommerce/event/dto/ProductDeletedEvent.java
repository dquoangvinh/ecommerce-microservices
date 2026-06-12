package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Published when a product is deleted.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductDeletedEvent implements Serializable {

    private EventMetadata metadata;
    private String productId;

}
