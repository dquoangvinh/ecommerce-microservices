package com.ecommerce.payment.config;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.web.SecurityFilterChain;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Test Security Configuration for Integration Tests.
 *
 * This configuration overrides the production OAuth2 Resource Server configuration
 * to allow testing with mock JWT tokens using Spring Security Test's jwt() post processor.
 *
 * The configuration:
 * - Provides a mock JwtDecoder that accepts test tokens
 * - Configures the security filter chain to use JWT authentication
 * - Allows public endpoints (webhooks, actuator) without authentication
 * - Requires authentication for all other endpoints
 */
@TestConfiguration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
public class TestSecurityConfig {

    /**
     * Mock JWT Decoder for testing.
     * This decoder accepts any token and returns a mock JWT with test claims.
     * In real tests, the jwt() post processor will override this with proper test tokens.
     */
    @Bean
    public JwtDecoder jwtDecoder() {
        return token -> Jwt.withTokenValue(token)
                .header("alg", "RS256")
                .header("typ", "JWT")
                .subject("test-user")
                .issuer("http://localhost:8180/realms/ecommerce")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .claim("preferred_username", "testuser")
                .claim("realm_access", Map.of("roles", List.of("USER")))
                .build();
    }

    /**
     * Security filter chain for integration tests.
     * Uses OAuth2 Resource Server with JWT but with a mock decoder.
     */
    @Bean
    @Order(1)
    public SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session ->
                    session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Public endpoints
                        .requestMatchers(
                                "/actuator/**",
                                "/api/v1/webhooks/**",
                                "/api/v1/payments/methods"
                        ).permitAll()
                        // All other requests require authentication
                        .anyRequest().authenticated()
                )
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.decoder(jwtDecoder()))
                );

        return http.build();
    }
}
