package com.ecommerce.common.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

/**
 * JPA Auditing configuration that only activates when explicitly enabled.
 *
 * Services using JPA (default): app.jpa.auditing.enabled=true (or not set)
 * Services NOT using JPA: set app.jpa.auditing.enabled=false in application.yml
 *
 * This uses @ConditionalOnProperty which is the recommended approach for shared libraries
 * (NOT @ConditionalOnBean which has bean processing order issues).
 *
 * @see <a href="https://docs.spring.io/spring-boot/docs/current/reference/html/features.html#features.developing-auto-configuration.condition-annotations">Spring Boot Conditional Annotations</a>
 */
@Configuration
@ConditionalOnProperty(name = "app.jpa.auditing.enabled", havingValue = "true", matchIfMissing = true)
@EnableJpaAuditing(auditorAwareRef = "auditorProvider")
public class JpaAuditingConfig {

    @Bean
    public AuditorAware<String> auditorProvider() {
        return () -> {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !authentication.isAuthenticated()) {
                return Optional.of("system");
            }
            return Optional.ofNullable(authentication.getName());
        };
    }

}
