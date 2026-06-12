package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.BankTransferConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;

/**
 * Bank Transfer provider using VietQR standard.
 * VietQR is NAPAS's standardized QR code format for bank transfers in Vietnam.
 * Supports 24/7 instant transfers between participating banks.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class BankTransferProvider implements PaymentProvider {

    private final BankTransferConfig bankTransferConfig;

    // VietQR EMVCo constants
    private static final String VIETQR_GUID = "A000000727";
    private static final String NAPAS_SERVICE_CODE = "QRIBFTTA"; // NAPAS transfer service

    @Override
    public Payment.PaymentMethod getPaymentMethod() {
        return Payment.PaymentMethod.BANK_TRANSFER;
    }

    @Override
    public PaymentInitResponse initPayment(Payment payment, String clientIp, String returnUrl) {
        try {
            // Generate transfer reference code (used for tracking)
            String transferCode = generateTransferCode(payment);
            long amount = payment.getAmount().longValue();

            // Generate VietQR code data
            String qrData = buildVietQRData(
                    bankTransferConfig.getBankCode(),
                    bankTransferConfig.getAccountNumber(),
                    amount,
                    transferCode
            );

            // Generate QR code URL (using img.vietqr.io or local generation)
            String qrCodeUrl = generateQRCodeUrl(
                    bankTransferConfig.getBankCode(),
                    bankTransferConfig.getAccountNumber(),
                    amount,
                    transferCode,
                    bankTransferConfig.getAccountName()
            );

            Instant expireTime = Instant.now().plusSeconds(bankTransferConfig.getExpireMinutes() * 60L);

            log.info("Bank transfer QR created for order: {}, transferCode: {}", payment.getOrderId(), transferCode);

            return PaymentInitResponse.builder()
                    .success(true)
                    .transactionId(transferCode)
                    .qrCodeUrl(qrCodeUrl)
                    .qrCodeData(qrData)
                    .expiredAt(expireTime)
                    .additionalData(Map.of(
                            "bankCode", bankTransferConfig.getBankCode(),
                            "accountNumber", bankTransferConfig.getAccountNumber(),
                            "accountName", bankTransferConfig.getAccountName(),
                            "amount", String.valueOf(amount),
                            "transferContent", transferCode,
                            "instruction", "Vui lòng chuyển khoản với nội dung: " + transferCode
                    ))
                    .build();

        } catch (Exception e) {
            log.error("Failed to create bank transfer QR for order: {}", payment.getOrderId(), e);
            return PaymentInitResponse.failure("BANK_TRANSFER_ERROR", e.getMessage());
        }
    }

    @Override
    public PaymentQueryResponse processCallback(Map<String, String> params) {
        String source = params.getOrDefault("source", "ADMIN");

        // SePay automatic webhook
        if ("SEPAY".equalsIgnoreCase(source)) {
            return processSepayCallback(params);
        }

        // Admin manual confirmation (fallback)
        return processAdminCallback(params);
    }

    /**
     * Process SePay webhook payload.
     * SePay sends: id, gateway, transactionDate, accountNumber, content,
     * transferType, transferAmount, accumulated, referenceCode, description.
     * We extract the transfer code (DH...) from the content field to match our payment.
     */
    private PaymentQueryResponse processSepayCallback(Map<String, String> params) {
        String content = params.getOrDefault("content", "");
        String amountStr = params.get("transferAmount");
        String referenceCode = params.get("referenceCode");
        String sepayId = params.get("id");
        String transferType = params.getOrDefault("transferType", "");

        // Only process inbound transfers
        if (!"in".equalsIgnoreCase(transferType)) {
            log.debug("SePay webhook skipped - outbound transfer: sepayId={}", sepayId);
            return PaymentQueryResponse.builder()
                    .success(false)
                    .status(Payment.PaymentStatus.PENDING)
                    .errorCode("OUTBOUND_TRANSFER")
                    .errorMessage("Giao dịch tiền ra, bỏ qua")
                    .rawResponse(params.toString())
                    .build();
        }

        // Extract our transfer code (DH...) from the bank transfer content
        String transactionId = extractTransferCode(content);

        PaymentQueryResponse.PaymentQueryResponseBuilder builder = PaymentQueryResponse.builder()
                .transactionId(transactionId)
                .providerTransactionId(sepayId)
                .bankTransactionNo(referenceCode)
                .rawResponse(params.toString());

        if (amountStr != null) {
            builder.paidAmount(new BigDecimal(amountStr));
        }

        if (transactionId != null) {
            log.info("SePay bank transfer verified: transactionId={}, sepayId={}, amount={}",
                    transactionId, sepayId, amountStr);
            return builder
                    .success(true)
                    .status(Payment.PaymentStatus.COMPLETED)
                    .paidAt(Instant.now())
                    .build();
        } else {
            log.warn("SePay webhook received but no transfer code found in content: '{}'", content);
            return builder
                    .success(false)
                    .status(Payment.PaymentStatus.PENDING)
                    .errorCode("NO_TRANSFER_CODE")
                    .errorMessage("Không tìm thấy mã chuyển khoản trong nội dung")
                    .build();
        }
    }

    /**
     * Process admin manual confirmation (fallback when SePay is not available).
     */
    private PaymentQueryResponse processAdminCallback(Map<String, String> params) {
        String transactionId = params.get("transactionId");
        String bankTransactionNo = params.get("bankTransactionNo");
        String status = params.get("status");
        String amountStr = params.get("amount");
        String verifiedBy = params.getOrDefault("verifiedBy", "SYSTEM");

        PaymentQueryResponse.PaymentQueryResponseBuilder builder = PaymentQueryResponse.builder()
                .transactionId(transactionId)
                .bankTransactionNo(bankTransactionNo)
                .rawResponse(params.toString());

        if (amountStr != null) {
            builder.paidAmount(new BigDecimal(amountStr));
        }

        if ("COMPLETED".equalsIgnoreCase(status) || "SUCCESS".equalsIgnoreCase(status)) {
            log.info("Bank transfer verified by admin: transactionId={}, bankTxnNo={}, verifiedBy={}",
                    transactionId, bankTransactionNo, verifiedBy);
            return builder
                    .success(true)
                    .status(Payment.PaymentStatus.COMPLETED)
                    .paidAt(Instant.now())
                    .build();
        } else if ("FAILED".equalsIgnoreCase(status) || "CANCELLED".equalsIgnoreCase(status)) {
            return builder
                    .success(false)
                    .status(Payment.PaymentStatus.FAILED)
                    .errorCode("TRANSFER_FAILED")
                    .errorMessage("Chuyển khoản thất bại hoặc bị hủy")
                    .build();
        } else {
            return builder
                    .success(true)
                    .status(Payment.PaymentStatus.PENDING)
                    .build();
        }
    }

    @Override
    public boolean verifyCallback(Map<String, String> params) {
        String source = params.get("source");

        // SePay webhook: verify API key from Authorization header
        if ("SEPAY".equalsIgnoreCase(source)) {
            String receivedApiKey = params.get("_sepayApiKey");
            String configuredApiKey = bankTransferConfig.getSepayApiKey();

            if (configuredApiKey == null || configuredApiKey.isBlank()) {
                log.warn("SePay API key not configured - rejecting webhook");
                return false;
            }
            boolean valid = configuredApiKey.equals(receivedApiKey);
            if (!valid) {
                log.warn("SePay webhook rejected - invalid API key");
            }
            return valid;
        }

        // Admin manual confirmation
        if ("ADMIN".equalsIgnoreCase(source)) {
            return true;
        }

        log.warn("Bank transfer callback rejected - unknown source: {}", source);
        return false;
    }

    /**
     * Extract transfer code (e.g. "DH550E84001703123456") from bank transfer content.
     * The code starts with "DH" followed by alphanumeric characters.
     */
    private String extractTransferCode(String content) {
        if (content == null || content.isBlank()) {
            return null;
        }
        java.util.regex.Matcher matcher = java.util.regex.Pattern
                .compile("(DH[A-Z0-9]+)")
                .matcher(content.toUpperCase());
        return matcher.find() ? matcher.group(1) : null;
    }

    /**
     * Generate unique transfer reference code for order tracking
     */
    private String generateTransferCode(Payment payment) {
        // Format: DH{orderId short}_{timestamp}
        // Example: DH12345_1703123456
        String orderIdShort = payment.getOrderId().toString().replace("-", "").substring(0, 8).toUpperCase();
        long timestamp = System.currentTimeMillis() / 1000;
        return "DH" + orderIdShort + timestamp;
    }

    /**
     * Build VietQR data string following EMVCo specification
     */
    private String buildVietQRData(String bankCode, String accountNumber, long amount, String transferContent) {
        StringBuilder qr = new StringBuilder();

        // Payload Format Indicator
        qr.append("000201");

        // Point of Initiation Method (12 = Dynamic QR)
        qr.append("010212");

        // Merchant Account Information (VietQR)
        String merchantAccount = buildMerchantAccountInfo(bankCode, accountNumber);
        qr.append("38").append(String.format("%02d", merchantAccount.length())).append(merchantAccount);

        // Transaction Currency (704 = VND)
        qr.append("5303704");

        // Transaction Amount
        if (amount > 0) {
            String amountStr = String.valueOf(amount);
            qr.append("54").append(String.format("%02d", amountStr.length())).append(amountStr);
        }

        // Country Code (VN)
        qr.append("5802VN");

        // Additional Data Field (Transfer content)
        if (transferContent != null && !transferContent.isEmpty()) {
            String additionalData = "08" + String.format("%02d", transferContent.length()) + transferContent;
            qr.append("62").append(String.format("%02d", additionalData.length())).append(additionalData);
        }

        // Calculate and append CRC
        String qrWithoutCRC = qr + "6304";
        String crc = calculateCRC16(qrWithoutCRC);
        qr.append("6304").append(crc);

        return qr.toString();
    }

    /**
     * Build VietQR Merchant Account Information
     */
    private String buildMerchantAccountInfo(String bankCode, String accountNumber) {
        StringBuilder info = new StringBuilder();

        // VietQR GUID
        info.append("00").append(String.format("%02d", VIETQR_GUID.length())).append(VIETQR_GUID);

        // Bank BIN
        info.append("01").append(String.format("%02d", bankCode.length())).append(bankCode);

        // Account Number
        info.append("02").append(String.format("%02d", accountNumber.length())).append(accountNumber);

        return info.toString();
    }

    /**
     * Generate QR code image URL using VietQR.io service
     */
    private String generateQRCodeUrl(String bankCode, String accountNumber, long amount,
                                      String transferContent, String accountName) {
        try {
            // Using img.vietqr.io API (free, no authentication required)
            String template = bankTransferConfig.getTemplate();
            String encodedContent = URLEncoder.encode(transferContent, StandardCharsets.UTF_8);
            String encodedName = URLEncoder.encode(accountName, StandardCharsets.UTF_8);

            return String.format(
                    "https://img.vietqr.io/image/%s-%s-%s.png?amount=%d&addInfo=%s&accountName=%s",
                    bankCode,
                    accountNumber,
                    template,
                    amount,
                    encodedContent,
                    encodedName
            );
        } catch (Exception e) {
            log.error("Failed to generate VietQR URL", e);
            return null;
        }
    }

    /**
     * Calculate CRC16 checksum (ISO 13239)
     */
    private String calculateCRC16(String data) {
        int crc = 0xFFFF;
        byte[] bytes = data.getBytes(StandardCharsets.UTF_8);

        for (byte b : bytes) {
            crc ^= (b & 0xFF) << 8;
            for (int i = 0; i < 8; i++) {
                if ((crc & 0x8000) != 0) {
                    crc = (crc << 1) ^ 0x1021;
                } else {
                    crc <<= 1;
                }
            }
            crc &= 0xFFFF;
        }

        return String.format("%04X", crc);
    }
}
