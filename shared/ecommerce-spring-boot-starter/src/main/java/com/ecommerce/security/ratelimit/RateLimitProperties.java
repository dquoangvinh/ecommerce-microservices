package com.ecommerce.security.ratelimit;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Rate limiting configuration properties.
 */
@Data
@ConfigurationProperties(prefix = "app.rate-limit")
public class RateLimitProperties {

    private boolean enabled = true;
    private int requestsPerSecond = 100;
    private int requestsPerMinute = 1000;
    private int burstCapacity = 150;
}
