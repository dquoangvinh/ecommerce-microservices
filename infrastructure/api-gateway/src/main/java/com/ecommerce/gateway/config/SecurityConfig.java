package com.ecommerce.gateway.config;

import jakarta.servlet.DispatcherType;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.ecommerce.gateway.filter.AuthenticatedUserHeaderFilter;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * Production Security Configuration for API Gateway (Spring MVC).
 *
 * <p>Uses deny-by-default (allow-list) approach as recommended by Spring Security 7:</p>
 * <ul>
 *   <li>Public endpoints: explicitly listed with {@code permitAll()}</li>
 *   <li>Admin endpoints: require {@code ROLE_ADMIN} authority</li>
 *   <li>API endpoints: require authentication</li>
 *   <li>Everything else: denied</li>
 * </ul>
 *
 * <p>All JWT tokens are issued by Keycloak (single issuer).
 * Validated via {@code spring.security.oauth2.resourceserver.jwt.issuer-uri}.</p>
 *
 * <p>This config is DISABLED when {@code app.security.local-dev-mode=true}.
 * In that case, {@link LocalSecurityConfig} is used instead (permits all requests).</p>
 *
 * @see LocalSecurityConfig
 */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.security.local-dev-mode", havingValue = "false", matchIfMissing = true)
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        // Allow MVC forwards and error dispatches (Spring Security 7 best practice)
                        .dispatcherTypeMatchers(DispatcherType.FORWARD, DispatcherType.ERROR).permitAll()

                        // ── Public endpoints (no authentication required) ──
                        .requestMatchers(
                                // Infrastructure
                                "/actuator/**",
                                "/fallback/**",

                                // Auth endpoints (registration)
                                "/api/v1/auth/**",
                                "/api/v1/users/register",
                                "/api/v1/users/check-email",

                                // Public catalog (products, categories, search)
                                "/api/v1/products/**",
                                "/api/v1/categories/**",
                                "/api/v1/search/**",

                                // Payment provider webhooks (VNPay/MoMo/SePay/COD) —
                                // MUST be public: external providers cannot carry a JWT.
                                // Safe: each provider's verifyCallback() validates the
                                // HMAC signature server-side, so a successful payment
                                // cannot be forged. Also used by the VNPay return-URL
                                // relay so the saga can complete on a localhost backend.
                                "/api/v1/webhooks/**",

                                // Public shipping (rates, methods, tracking)
                                "/api/v1/shipping/methods",
                                "/api/v1/shipping/methods/**",
                                "/api/v1/shipping/rates",
                                "/api/v1/shipping/tracking/**",

                                // Public inventory (stock availability check)
                                "/api/v1/inventory/batch-availability",
                                "/api/v1/inventory/product/*/availability",

                                // Public recommendations (trending, similar, cart-based)
                                "/api/v1/recommendations/trending",
                                "/api/v1/recommendations/products/**",
                                "/api/v1/recommendations/cart",

                                // Public chatbot
                                "/api/v1/chat/**"
                        ).permitAll()

                        // ── Admin endpoints (require ADMIN role) ──
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")

                        // ── All other API endpoints require authentication ──
                        .requestMatchers("/api/v1/**").authenticated()

                        // ── Deny everything else (deny-by-default / allow-list pattern) ──
                        .anyRequest().denyAll()
                )
                // Single Keycloak issuer JWT validation
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakJwtAuthenticationConverter()))
                )
                // Inject X-User-* headers after JWT authentication, before authorization
                .addFilterBefore(new AuthenticatedUserHeaderFilter(), AuthorizationFilter.class)
                .build();
    }

    /**
     * Extracts roles from Keycloak JWT claims and maps them to Spring Security authorities.
     *
     * <p>Reads roles from {@code realm_access.roles} (Keycloak standard format)
     * and normalizes them with the {@code ROLE_} prefix.</p>
     */
    @Bean
    public JwtAuthenticationConverter keycloakJwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Collection<GrantedAuthority> authorities = new LinkedHashSet<>();

            // Keycloak realm roles: realm_access.roles
            Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
            if (realmAccess != null) {
                Object roles = realmAccess.get("roles");
                if (roles instanceof Collection<?> roleCollection) {
                    for (Object role : roleCollection) {
                        String r = role.toString().trim();
                        if (!r.startsWith("ROLE_")) {
                            r = "ROLE_" + r;
                        }
                        authorities.add(new SimpleGrantedAuthority(r));
                    }
                }
            }

            // Default to ROLE_USER if no roles found
            if (authorities.isEmpty()) {
                authorities.add(new SimpleGrantedAuthority("ROLE_USER"));
            }

            return authorities;
        });
        return converter;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of(
                "http://localhost:3000",
                "http://localhost:8080",
                "https://scrawniest-glynis-unafraid.ngrok-free.dev"
        ));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(List.of("Authorization", "X-Correlation-ID"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

}
