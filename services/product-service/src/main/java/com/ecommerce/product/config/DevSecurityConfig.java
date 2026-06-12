package com.ecommerce.product.config;

import com.ecommerce.security.filter.GatewayAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Development-only security config for local profile.
 *
 * <p>Permits all HTTP requests but keeps {@code @PreAuthorize} enabled so that
 * admin endpoints still require the correct role. The {@link GatewayAuthenticationFilter}
 * creates a {@code SecurityContext} from {@code X-User-Id} / {@code X-User-Role} headers
 * injected by the API Gateway's {@code DevUserHeaderFilter}.</p>
 *
 * <p>This mirrors the production Gateway-Trust pattern at the local level:
 * Gateway validates (or in dev, fakes) identity → forwards headers →
 * microservice trusts headers and enforces role-based access.</p>
 */
@Configuration
@Profile("local")
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@RequiredArgsConstructor
@Order(-100)
@ConditionalOnProperty(name = "app.security.oauth2.enabled", havingValue = "false")
public class DevSecurityConfig {

    private final GatewayAuthenticationFilter gatewayAuthenticationFilter;

    @Bean("devSecurityFilterChain")
    @Primary
    @Order(-100)
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .addFilterBefore(gatewayAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
            .authorizeHttpRequests(auth -> auth
                .anyRequest().permitAll()
            );
        return http.build();
    }
}
