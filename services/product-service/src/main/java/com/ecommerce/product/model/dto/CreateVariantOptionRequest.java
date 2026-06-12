package com.ecommerce.product.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateVariantOptionRequest {

    @NotBlank(message = "Variant option name is required")
    @Size(max = 100, message = "Variant option name cannot exceed 100 characters")
    private String name;

    private Integer displayOrder;

    @NotEmpty(message = "At least one value is required")
    @Size(max = 20, message = "Maximum 20 values per option")
    private List<@NotBlank @Size(max = 100) String> values;

}
