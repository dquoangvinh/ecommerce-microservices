package com.ecommerce.payment.provider.dto;

import com.ecommerce.payment.model.entity.Payment;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentQueryResponse {
    private boolean success;
    private String transactionId;
    private String providerTransactionId;
    private Payment.PaymentStatus status;
    private BigDecimal amount;
    private BigDecimal paidAmount;
    private String bankCode;
    private String bankTransactionNo;
    private Instant paidAt;
    private String errorCode;
    private String errorMessage;
    private String rawResponse;

    public static PaymentQueryResponse success(String transactionId, Payment.PaymentStatus status) {
        return PaymentQueryResponse.builder()
                .success(true)
                .transactionId(transactionId)
                .status(status)
                .build();
    }

    public static PaymentQueryResponse completed(String transactionId, BigDecimal paidAmount, Instant paidAt) {
        return PaymentQueryResponse.builder()
                .success(true)
                .transactionId(transactionId)
                .status(Payment.PaymentStatus.COMPLETED)
                .paidAmount(paidAmount)
                .paidAt(paidAt)
                .build();
    }

    public static PaymentQueryResponse failed(String transactionId, String errorCode, String errorMessage) {
        return PaymentQueryResponse.builder()
                .success(false)
                .transactionId(transactionId)
                .status(Payment.PaymentStatus.FAILED)
                .errorCode(errorCode)
                .errorMessage(errorMessage)
                .build();
    }
}
