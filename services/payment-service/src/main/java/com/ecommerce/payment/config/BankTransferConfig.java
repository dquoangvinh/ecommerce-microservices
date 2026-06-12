package com.ecommerce.payment.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
@ConfigurationProperties(prefix = "payment.bank-transfer")
@Data
public class BankTransferConfig {
    /**
     * Merchant's bank code (BIN - Bank Identification Number)
     * Examples: 970415 (VietinBank), 970436 (Vietcombank), 970418 (BIDV)
     */
    private String bankCode;

    /**
     * Merchant's bank account number
     */
    private String accountNumber;

    /**
     * Merchant's account holder name
     */
    private String accountName;

    /**
     * VietQR API endpoint for QR code generation (optional)
     * If not provided, uses local VietQR generation
     * Example: https://api.vietqr.io/v2/generate
     */
    private String vietQrApiUrl;

    /**
     * VietQR template type
     * compact, compact2, qr_only, print
     */
    private String template = "compact2";

    /**
     * Payment expiration time in minutes
     */
    private int expireMinutes = 30;

    /**
     * Enable automatic payment verification via bank API (if available)
     */
    private boolean autoVerify = false;

    /**
     * SePay API key for webhook verification.
     * SePay sends this in the Authorization header: "Apikey YOUR_API_KEY"
     */
    private String sepayApiKey;

    /**
     * Supported banks for receiving transfers
     */
    private List<BankInfo> supportedBanks;

    @Data
    public static class BankInfo {
        private String code;      // Bank BIN code
        private String name;      // Bank name
        private String shortName; // Bank short name (e.g., VCB, TCB)
        private String logo;      // Bank logo URL
    }
}
