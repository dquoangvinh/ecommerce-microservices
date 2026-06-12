package com.ecommerce.security.config;

import com.ecommerce.security.filter.GatewayAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Gateway-Trust Security Configuration.
 *
 * <p>Active when {@code app.security.oauth2.enabled=false}. Used for local development
 * where services run behind API Gateway. The Gateway handles JWT validation, so
 * downstream services permit all requests and extract user context from headers.</p>
 *
 * <p>Pattern: Gateway-Only Validation (standard microservice security pattern)</p>
 * <ul>
 *   <li>API Gateway validates JWT tokens</li>
 *   <li>Gateway forwards user context as headers (X-User-Id, X-User-Role, X-User-Email)</li>
 *   <li>Microservices trust the Gateway and permit all requests</li>
 *   <li>{@link GatewayAuthenticationFilter} creates SecurityContext from headers</li>
 * </ul>
 *
 * <p>Uses {@code @ConditionalOnMissingBean} to back off when a service defines its own
 * SecurityFilterChain (e.g. DevSecurityConfig). To prevent Spring Boot's OAuth2
 * auto-configuration from creating a competing chain, services must exclude
 * {@code OAuth2ResourceServerAutoConfiguration} in their local profile.</p>
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.security.oauth2.enabled", havingValue = "false")
public class BaseSecurityConfig {

    private final SecurityProperties securityProperties;
    private final GatewayAuthenticationFilter gatewayAuthenticationFilter;

    @Bean
    @Order(1)
    @ConditionalOnMissingBean(SecurityFilterChain.class)
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Add GatewayAuthenticationFilter to create authentication from headers
                // This allows @PreAuthorize("isAuthenticated()") to work in Gateway-Trust mode
                .addFilterBefore(gatewayAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                // When oauth2 is disabled, we trust the API Gateway has validated the request
                // Permit all requests - Gateway-Only Validation pattern
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll());

        // Only enable CORS if configured (disable when running behind API Gateway)
        if (securityProperties.getCors().isEnabled()) {
            http.cors(cors -> cors.configurationSource(corsConfigurationSource()));
        } else {
            http.cors(AbstractHttpConfigurer::disable);
        }

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        SecurityProperties.Cors corsConfig = securityProperties.getCors();

        configuration.setAllowedOrigins(corsConfig.getAllowedOrigins());
        configuration.setAllowedMethods(corsConfig.getAllowedMethods());
        configuration.setAllowedHeaders(corsConfig.getAllowedHeaders());
        configuration.setExposedHeaders(corsConfig.getExposedHeaders());
        configuration.setAllowCredentials(corsConfig.isAllowCredentials());
        configuration.setMaxAge(corsConfig.getMaxAge());

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

}
