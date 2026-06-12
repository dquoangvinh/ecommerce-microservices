package com.ecommerce.user.config;

import com.ecommerce.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component("userSecurity")
@RequiredArgsConstructor
public class UserSecurity {

    private final UserRepository userRepository;

    public boolean isOwner(UUID userId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }

        String currentPrincipal = authentication.getName();
        return userRepository.findById(userId)
                .map(user -> currentPrincipal.equals(user.getEmail())
                        || currentPrincipal.equals(user.getUsername())
                        || currentPrincipal.equals(user.getId().toString())
                        || (user.getKeycloakId() != null && currentPrincipal.equals(user.getKeycloakId().toString())))
                .orElse(false);
    }

    public boolean isOwner(String username) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }

        return authentication.getName().equals(username);
    }

}
