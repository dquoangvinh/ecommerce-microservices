package com.ecommerce.user.model.dto;

import com.ecommerce.user.model.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserDto {

    private UUID id;
    private UUID keycloakId;
    private String username;
    private String email;
    private String fullName;
    private String firstName;
    private String lastName;
    private String phone;
    private String avatarUrl;
    private String nickname;
    private LocalDate dateOfBirth;
    private String gender;
    private User.UserStatus status;
    private boolean emailVerified;
    private Instant lastLoginAt;
    private Set<String> roles;
    private Instant createdAt;
    private Instant updatedAt;

}
