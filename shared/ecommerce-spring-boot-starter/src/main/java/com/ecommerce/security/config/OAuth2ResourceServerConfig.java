package com.ecommerce.security.config;

import com.ecommerce.security.converter.KeycloakJwtAuthenticationConverter;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.http.HttpMethod;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtDecoders;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * OAuth2 Resource Server Security Configuration.
 *
 * This configuration enables JWT-based authentication using Spring Security's
 * OAuth2 Resource Server support. It integrates with Keycloak as the Identity Provider.
 *
 * Features:
 * - JWT validation using Keycloak's public keys (JWKS)
 * - Role extraction from Keycloak realm_access and resource_access claims
 * - CORS configuration
 * - Stateless session management
 * - Method-level security with @PreAuthorize
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.security.oauth2.enabled", havingValue = "true", matchIfMissing = true)
public class OAuth2ResourceServerConfig {

    private final SecurityProperties securityProperties;
    private final KeycloakJwtAuthenticationConverter keycloakJwtAuthenticationConverter;

    /**
     * Main security filter chain for OAuth2 Resource Server.
     * Configures JWT authentication with Keycloak token validation.
     * Uses @ConditionalOnMissingBean to allow test configurations to override.
     */
    @Bean
    @ConditionalOnMissingBean(SecurityFilterChain.class)
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // Disable CSRF for stateless API
                .csrf(AbstractHttpConfigurer::disable)

                // Configure CORS conditionally - default disabled to avoid duplicate headers with API Gateway
                .cors(cors -> {
                    if (securityProperties.getCors().isEnabled()) {
                        cors.configurationSource(corsConfigurationSource());
                    } else {
                        cors.disable();
                    }
                })

                // Stateless session management
                .sessionManagement(session ->
                    session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                // Authorization rules
                .authorizeHttpRequests(auth -> {
                        // Public endpoints (actuator, swagger, health checks)
                        auth.requestMatchers(
                                "/actuator/**",
                                "/actuator/health/**",
                                "/actuator/info",
                                "/actuator/prometheus",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).permitAll();

                        // Custom public endpoints from configuration (all methods)
                        if (!securityProperties.getPublicEndpoints().isEmpty()) {
                            auth.requestMatchers(
                                    securityProperties.getPublicEndpoints().toArray(String[]::new)
                            ).permitAll();
                        }

                        // Public read-only endpoints (GET only) - for product catalog, categories, etc.
                        if (!securityProperties.getPublicReadEndpoints().isEmpty()) {
                            auth.requestMatchers(
                                    HttpMethod.GET,
                                    securityProperties.getPublicReadEndpoints().toArray(String[]::new)
                            ).permitAll();
                        }

                        // All other requests require authentication
                        auth.anyRequest().authenticated();
                })

                // OAuth2 Resource Server with JWT
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt
                                .jwtAuthenticationConverter(keycloakJwtAuthenticationConverter)
                        )
                );

        return http.build();
    }

    /**
     * JWT Decoder bean that validates tokens against Keycloak's JWKS endpoint.
     *
     * When {@code app.security.oauth2.jwk-set-uri} is configured, key retrieval is
     * decoupled from issuer validation: keys are fetched from the JWK Set URI
     * (reachable on the internal Docker network, e.g. http://keycloak:8180/...),
     * while the {@code iss} claim is validated against {@code issuer-uri} (the
     * public value tokens actually carry, e.g. http://localhost:8180/... issued
     * to the host-authenticated frontend). This avoids the "iss claim is not
     * valid" mismatch when the token producer and the resource server reach
     * Keycloak via different hostnames.
     *
     * When jwk-set-uri is not set, falls back to issuer-based discovery
     * (unchanged behavior). Uses @ConditionalOnMissingBean to allow test
     * configurations to override.
     */
    @Bean
    @ConditionalOnMissingBean(JwtDecoder.class)
    @ConditionalOnProperty(name = "spring.security.oauth2.resourceserver.jwt.issuer-uri")
    public JwtDecoder jwtDecoder() {
        SecurityProperties.OAuth2 oauth2 = securityProperties.getOauth2();
        String issuerUri = oauth2.getIssuerUri();
        String jwkSetUri = oauth2.getJwkSetUri();
        String acceptedIssuer = oauth2.getAcceptedIssuer();

        // Key source: explicit jwk-set-uri when provided, otherwise discovered
        // from issuer-uri. Both must be reachable from THIS service — on the
        // internal Docker network that is http://keycloak:8180/... .
        // JwtDecoders.fromIssuerLocation returns a NimbusJwtDecoder.
        NimbusJwtDecoder decoder = (jwkSetUri != null && !jwkSetUri.isBlank())
                ? NimbusJwtDecoder.withJwkSetUri(jwkSetUri).build()
                : (NimbusJwtDecoder) JwtDecoders.fromIssuerLocation(issuerUri);

        // Validate the iss claim against the PUBLIC issuer the token actually
        // carries (the frontend authenticates via host localhost:8180), which
        // differs from the internal key-fetch address. Falls back to issuer-uri
        // when no accepted-issuer is configured (preserves single-host behavior).
        String expectedIssuer = (acceptedIssuer != null && !acceptedIssuer.isBlank())
                ? acceptedIssuer
                : issuerUri;
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(expectedIssuer));
        return decoder;
    }

    /**
     * CORS configuration source.
     */
    @Bean
    @ConditionalOnMissingBean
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

    /**
     * Password encoder for local authentication (if needed).
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
