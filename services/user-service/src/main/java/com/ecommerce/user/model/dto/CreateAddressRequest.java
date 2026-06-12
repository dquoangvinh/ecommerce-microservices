package com.ecommerce.user.model.dto;

import com.ecommerce.user.model.entity.Address;
import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request DTO for creating a new address.
 * Includes validation for Vietnam phone format and required fields.
 *
 * Note: Uses @JsonAlias to accept both frontend and backend field names.
 * Frontend sends: recipientName, streetAddress, state
 * Backend stores: fullName, addressLine1, district
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateAddressRequest {

    @Builder.Default
    private Address.AddressType type = Address.AddressType.SHIPPING;

    @NotBlank(message = "Full name is required")
    @Size(max = 100, message = "Full name cannot exceed 100 characters")
    @JsonAlias({"recipientName", "fullName"})
    private String fullName;

    @NotBlank(message = "Phone number is required")
    @Size(max = 20, message = "Phone cannot exceed 20 characters")
    @Pattern(
            regexp = "^(0|\\+84)[0-9]{9,10}$",
            message = "Phone number must be in Vietnam format (starts with 0 or +84)"
    )
    private String phone;

    @NotBlank(message = "Address line 1 is required")
    @Size(max = 255, message = "Address line 1 cannot exceed 255 characters")
    @JsonAlias({"streetAddress", "addressLine1"})
    private String addressLine1;

    @Size(max = 255, message = "Address line 2 cannot exceed 255 characters")
    private String addressLine2;

    @NotBlank(message = "City is required")
    @Size(max = 100, message = "City cannot exceed 100 characters")
    private String city;

    @Size(max = 100, message = "District cannot exceed 100 characters")
    @JsonAlias({"state", "district"})
    private String district;

    @Size(max = 100, message = "Ward cannot exceed 100 characters")
    private String ward;

    @Size(max = 20, message = "Postal code cannot exceed 20 characters")
    private String postalCode;

    @Size(max = 100, message = "Country cannot exceed 100 characters")
    @Builder.Default
    private String country = "Vietnam";

    @JsonProperty("isDefault")
    @Builder.Default
    private boolean isDefault = false;

}
