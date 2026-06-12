package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/**
 * Published when user profile is updated.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserUpdatedEvent implements Serializable {

    private EventMetadata metadata;
    private String userId;
    private String username;
    private String email;
    private String firstName;
    private String lastName;

}
