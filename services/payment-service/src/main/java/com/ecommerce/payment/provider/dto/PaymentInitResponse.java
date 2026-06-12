package com.ecommerce.payment.provider.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentInitResponse {
    private boolean success;
    private String transactionId;
    private String paymentUrl;
    private String qrCodeUrl;
    private String qrCodeData;
    private Instant expiredAt;
    private String errorCode;
    private String errorMessage;
    /**
     * Additional data for specific payment methods
     * e.g., bank transfer instructions, account details
     */
    private Map<String, String> additionalData;

    public static PaymentInitResponse success(String transactionId, String paymentUrl) {
        return PaymentInitResponse.builder()
                .success(true)
                .transactionId(transactionId)
                .paymentUrl(paymentUrl)
                .build();
    }

    public static PaymentInitResponse successWithQR(String transactionId, String qrCodeUrl, String qrCodeData) {
        return PaymentInitResponse.builder()
                .success(true)
                .transactionId(transactionId)
                .qrCodeUrl(qrCodeUrl)
                .qrCodeData(qrCodeData)
                .build();
    }

    public static PaymentInitResponse failure(String errorCode, String errorMessage) {
        return PaymentInitResponse.builder()
                .success(false)
                .errorCode(errorCode)
                .errorMessage(errorMessage)
                .build();
    }
}
