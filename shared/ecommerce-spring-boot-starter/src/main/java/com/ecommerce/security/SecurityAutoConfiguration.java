package com.ecommerce.security;

import com.ecommerce.security.config.BaseSecurityConfig;
import com.ecommerce.security.config.OAuth2ResourceServerConfig;
import com.ecommerce.security.config.SecurityProperties;
import com.ecommerce.security.converter.KeycloakJwtAuthenticationConverter;
import com.ecommerce.security.filter.GatewayAuthenticationFilter;
import com.ecommerce.security.filter.SecurityHeadersFilter;
import com.ecommerce.security.ratelimit.RateLimitBucketManager;
import com.ecommerce.security.ratelimit.RateLimitFilter;
import com.ecommerce.security.ratelimit.RateLimitProperties;
import com.ecommerce.security.service.SecurityContextService;
import com.ecommerce.security.util.AuthenticationUtils;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.Ordered;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;

/**
 * Auto-configuration for E-commerce Security.
 *
 * Provides: OAuth2 Resource Server with Keycloak, security headers,
 * rate limiting, and authentication utilities.
 *
 * Filters are registered via FilterRegistrationBean (Spring Boot 4 best practice).
 * @Configuration classes are imported via @Import.
 * Plain components are registered via @Bean methods.
 */
@AutoConfiguration
@ConditionalOnClass(EnableWebSecurity.class)
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@EnableConfigurationProperties({SecurityProperties.class, RateLimitProperties.class})
@Import({
        // @Configuration classes with @Bean methods — OK for @Import
        OAuth2ResourceServerConfig.class,
        BaseSecurityConfig.class
})
public class SecurityAutoConfiguration {

    // ==========================================
    // Components (registered via @Bean)
    // ==========================================

    @Bean
    @ConditionalOnMissingBean(KeycloakJwtAuthenticationConverter.class)
    public KeycloakJwtAuthenticationConverter ecommerceKeycloakJwtConverter(SecurityProperties properties) {
        return new KeycloakJwtAuthenticationConverter(properties);
    }

    @Bean
    public SecurityContextService securityContextService() {
        return new SecurityContextService();
    }

    // AuthenticationUtils is a static utility class — no bean registration needed

    // ==========================================
    // Rate Limiting
    // ==========================================

    @Bean
    public RateLimitBucketManager rateLimitBucketManager(RateLimitProperties properties) {
        return new RateLimitBucketManager(properties);
    }

    // ==========================================
    // Filters (registered via FilterRegistrationBean)
    // ==========================================

    @Bean
    public FilterRegistrationBean<SecurityHeadersFilter> securityHeadersFilter() {
        FilterRegistrationBean<SecurityHeadersFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new SecurityHeadersFilter());
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
        registration.addUrlPatterns("/*");
        return registration;
    }

    @Bean
    @ConditionalOnProperty(name = "app.security.oauth2.enabled", havingValue = "false")
    public GatewayAuthenticationFilter gatewayAuthenticationFilter() {
        return new GatewayAuthenticationFilter();
    }

    @Bean
    @ConditionalOnProperty(name = "app.rate-limit.enabled", havingValue = "true", matchIfMissing = true)
    public FilterRegistrationBean<RateLimitFilter> rateLimitFilter(
            RateLimitBucketManager bucketManager, RateLimitProperties properties) {
        FilterRegistrationBean<RateLimitFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new RateLimitFilter(bucketManager, properties));
        registration.setOrder(1);
        registration.addUrlPatterns("/*");
        return registration;
    }
}
