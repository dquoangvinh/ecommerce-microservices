package com.ecommerce.payment.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "payment.momo")
@Getter
@Setter
public class MoMoConfig {
    private String partnerCode;
    private String accessKey;
    private String secretKey;
    private String baseUrl;
    private String returnUrl;
    private String ipnUrl;
    private int expireMinutes = 15;
    private int timeoutSeconds = 30;
}
