package com.ecommerce.payment.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;

@Configuration
@ConfigurationProperties(prefix = "payment.cod")
@Data
public class CODConfig {
    /**
     * Whether COD payment method is enabled
     */
    private boolean enabled = true;

    /**
     * Maximum order amount allowed for COD
     * Default: 10,000,000 VND
     */
    private BigDecimal maxAmount = new BigDecimal("10000000");

    /**
     * Minimum order amount required for COD
     * Default: 0 VND (no minimum)
     */
    private BigDecimal minAmount = BigDecimal.ZERO;

    /**
     * Additional fee for COD (percentage of order amount)
     * Default: 0%
     */
    private BigDecimal feePercentage = BigDecimal.ZERO;

    /**
     * Fixed additional fee for COD
     * Default: 0 VND
     */
    private BigDecimal fixedFee = BigDecimal.ZERO;

    /**
     * Whether to allow COD for first-time customers
     */
    private boolean allowFirstTimeCustomer = true;

    /**
     * Number of days to wait before COD payment is auto-cancelled
     * Default: 7 days
     */
    private int autoCancelDays = 7;
}
