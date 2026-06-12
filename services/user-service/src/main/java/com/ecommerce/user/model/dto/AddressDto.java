package com.ecommerce.user.model.dto;

import com.ecommerce.user.model.entity.Address;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * DTO for returning address information to clients.
 * Used for both single address retrieval and listing addresses.
 *
 * Note: Uses @JsonProperty annotations to match frontend API contract.
 * Frontend expects: recipientName, streetAddress, state, isDefault
 * Backend stores: fullName, addressLine1, district, isDefault
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AddressDto {

    private UUID id;

    private Address.AddressType type;

    @JsonProperty("recipientName")
    private String fullName;

    private String phone;

    @JsonProperty("streetAddress")
    private String addressLine1;

    private String addressLine2;

    private String city;

    @JsonProperty("state")
    private String district;

    private String ward;

    private String postalCode;

    private String country;

    @JsonProperty("isDefault")
    private boolean isDefault;

    private Instant createdAt;

    private Instant updatedAt;

}
