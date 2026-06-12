package com.ecommerce.security.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
public class SecurityContextService {

    public Optional<String> getCurrentUsername() {
        return Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication())
                .filter(Authentication::isAuthenticated)
                .map(Authentication::getName);
    }

    public String getCurrentUsernameOrSystem() {
        return getCurrentUsername().orElse("system");
    }

    public Set<String> getCurrentUserRoles() {
        return Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication())
                .filter(Authentication::isAuthenticated)
                .map(auth -> auth.getAuthorities().stream()
                        .map(GrantedAuthority::getAuthority)
                        .collect(Collectors.toSet()))
                .orElse(Collections.emptySet());
    }

    public boolean hasRole(String role) {
        String fullRole = role.startsWith("ROLE_") ? role : "ROLE_" + role;
        return getCurrentUserRoles().contains(fullRole);
    }

    public boolean hasAnyRole(String... roles) {
        Set<String> currentRoles = getCurrentUserRoles();
        for (String role : roles) {
            String fullRole = role.startsWith("ROLE_") ? role : "ROLE_" + role;
            if (currentRoles.contains(fullRole)) {
                return true;
            }
        }
        return false;
    }

    public boolean isAuthenticated() {
        return Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication())
                .map(Authentication::isAuthenticated)
                .orElse(false);
    }

}
