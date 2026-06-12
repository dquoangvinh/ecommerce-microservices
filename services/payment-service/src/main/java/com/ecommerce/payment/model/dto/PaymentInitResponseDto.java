package com.ecommerce.payment.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Response DTO for payment initialization
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentInitResponseDto {
    /**
     * Internal payment ID
     */
    private UUID paymentId;

    /**
     * Order ID this payment belongs to
     */
    private UUID orderId;

    /**
     * Transaction ID from payment provider
     */
    private String transactionId;

    /**
     * URL to redirect user for payment (for VNPay, MoMo web)
     */
    private String paymentUrl;

    /**
     * QR code image URL (for VietQR, MoMo QR)
     */
    private String qrCodeUrl;

    /**
     * Raw QR code data (for generating QR client-side)
     */
    private String qrCodeData;

    /**
     * Payment expiration time
     */
    private Instant expiredAt;

    /**
     * Whether initialization was successful
     */
    private boolean success;

    /**
     * Error code if initialization failed
     */
    private String errorCode;

    /**
     * Error message if initialization failed
     */
    private String errorMessage;

    /**
     * Additional data specific to payment method
     * e.g., bank account info for bank transfer, COD instructions
     */
    private Map<String, String> additionalData;
}
