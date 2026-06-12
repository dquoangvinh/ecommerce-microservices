package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.VNPayConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Component
@RequiredArgsConstructor
@Slf4j
public class VNPayProvider implements PaymentProvider {

    private final VNPayConfig vnPayConfig;

    private static final DateTimeFormatter VN_DATE_FORMAT =
            DateTimeFormatter.ofPattern("yyyyMMddHHmmss").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Override
    public Payment.PaymentMethod getPaymentMethod() {
        return Payment.PaymentMethod.VNPAY;
    }

    @Override
    public PaymentInitResponse initPayment(Payment payment, String clientIp, String returnUrl) {
        try {
            String txnRef = payment.getId().toString().replace("-", "").substring(0, 16);
            long amount = payment.getAmount().multiply(BigDecimal.valueOf(100)).longValue();

            Instant now = Instant.now();
            Instant expireTime = now.plusSeconds(vnPayConfig.getExpireMinutes() * 60L);

            Map<String, String> params = new TreeMap<>();
            params.put("vnp_Version", vnPayConfig.getVersion());
            params.put("vnp_Command", vnPayConfig.getCommand());
            params.put("vnp_TmnCode", vnPayConfig.getTmnCode());
            params.put("vnp_Amount", String.valueOf(amount));
            params.put("vnp_CurrCode", vnPayConfig.getCurrCode());
            params.put("vnp_TxnRef", txnRef);
            params.put("vnp_OrderInfo", "Thanh toan don hang " + payment.getOrderId());
            params.put("vnp_OrderType", "other");
            params.put("vnp_Locale", vnPayConfig.getLocale());
            params.put("vnp_ReturnUrl", returnUrl != null ? returnUrl : vnPayConfig.getReturnUrl());
            params.put("vnp_IpAddr", clientIp);
            params.put("vnp_CreateDate", VN_DATE_FORMAT.format(now));
            params.put("vnp_ExpireDate", VN_DATE_FORMAT.format(expireTime));

            // Build query string
            StringBuilder query = new StringBuilder();
            StringBuilder hashData = new StringBuilder();

            for (Map.Entry<String, String> entry : params.entrySet()) {
                if (hashData.length() > 0) {
                    hashData.append('&');
                    query.append('&');
                }
                hashData.append(entry.getKey()).append('=').append(URLEncoder.encode(entry.getValue(), StandardCharsets.US_ASCII));
                query.append(URLEncoder.encode(entry.getKey(), StandardCharsets.US_ASCII))
                     .append('=')
                     .append(URLEncoder.encode(entry.getValue(), StandardCharsets.US_ASCII));
            }

            String secureHash = hmacSHA512(vnPayConfig.getHashSecret(), hashData.toString());
            String paymentUrl = vnPayConfig.getPayUrl() + "?" + query + "&vnp_SecureHash=" + secureHash;

            log.info("VNPay payment URL created for order: {}, txnRef: {}", payment.getOrderId(), txnRef);

            return PaymentInitResponse.builder()
                    .success(true)
                    .transactionId(txnRef)
                    .paymentUrl(paymentUrl)
                    .expiredAt(expireTime)
                    .build();

        } catch (Exception e) {
            log.error("Failed to create VNPay payment URL for order: {}", payment.getOrderId(), e);
            return PaymentInitResponse.failure("VNPAY_ERROR", e.getMessage());
        }
    }

    @Override
    public PaymentQueryResponse processCallback(Map<String, String> params) {
        String vnpResponseCode = params.get("vnp_ResponseCode");
        String vnpTxnRef = params.get("vnp_TxnRef");
        String vnpAmount = params.get("vnp_Amount");
        String vnpBankCode = params.get("vnp_BankCode");
        String vnpBankTranNo = params.get("vnp_BankTranNo");
        String vnpPayDate = params.get("vnp_PayDate");
        String vnpTransactionNo = params.get("vnp_TransactionNo");

        PaymentQueryResponse.PaymentQueryResponseBuilder builder = PaymentQueryResponse.builder()
                .transactionId(vnpTxnRef)
                .providerTransactionId(vnpTransactionNo)
                .bankCode(vnpBankCode)
                .bankTransactionNo(vnpBankTranNo)
                .rawResponse(params.toString());

        if (vnpAmount != null) {
            builder.paidAmount(new BigDecimal(vnpAmount).divide(BigDecimal.valueOf(100)));
        }

        if (vnpPayDate != null) {
            try {
                Instant paidAt = Instant.from(VN_DATE_FORMAT.parse(vnpPayDate));
                builder.paidAt(paidAt);
            } catch (Exception e) {
                log.warn("Failed to parse VNPay pay date: {}", vnpPayDate);
            }
        }

        if ("00".equals(vnpResponseCode)) {
            return builder
                    .success(true)
                    .status(Payment.PaymentStatus.COMPLETED)
                    .build();
        } else {
            return builder
                    .success(false)
                    .status(Payment.PaymentStatus.FAILED)
                    .errorCode(vnpResponseCode)
                    .errorMessage(getVNPayErrorMessage(vnpResponseCode))
                    .build();
        }
    }

    @Override
    public boolean verifyCallback(Map<String, String> params) {
        String vnpSecureHash = params.get("vnp_SecureHash");
        if (vnpSecureHash == null) {
            return false;
        }

        // Remove hash fields for verification
        Map<String, String> verifyParams = new TreeMap<>(params);
        verifyParams.remove("vnp_SecureHash");
        verifyParams.remove("vnp_SecureHashType");

        StringBuilder hashData = new StringBuilder();
        for (Map.Entry<String, String> entry : verifyParams.entrySet()) {
            if (entry.getValue() != null && !entry.getValue().isEmpty()) {
                if (hashData.length() > 0) {
                    hashData.append('&');
                }
                hashData.append(entry.getKey()).append('=').append(URLEncoder.encode(entry.getValue(), StandardCharsets.US_ASCII));
            }
        }

        String calculatedHash = hmacSHA512(vnPayConfig.getHashSecret(), hashData.toString());
        return calculatedHash.equalsIgnoreCase(vnpSecureHash);
    }

    private String hmacSHA512(String key, String data) {
        try {
            Mac hmac = Mac.getInstance("HmacSHA512");
            SecretKeySpec secretKeySpec = new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA512");
            hmac.init(secretKeySpec);
            byte[] hash = hmac.doFinal(data.getBytes(StandardCharsets.UTF_8));

            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (Exception e) {
            throw new RuntimeException("Failed to calculate HMAC SHA512", e);
        }
    }

    private String getVNPayErrorMessage(String responseCode) {
        return switch (responseCode) {
            case "07" -> "Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường)";
            case "09" -> "Thẻ/Tài khoản chưa đăng ký dịch vụ InternetBanking";
            case "10" -> "Xác thực thông tin thẻ/tài khoản không đúng quá 3 lần";
            case "11" -> "Đã hết hạn chờ thanh toán";
            case "12" -> "Thẻ/Tài khoản bị khóa";
            case "13" -> "Mã OTP không chính xác";
            case "24" -> "Khách hàng hủy giao dịch";
            case "51" -> "Tài khoản không đủ số dư";
            case "65" -> "Tài khoản vượt quá hạn mức giao dịch trong ngày";
            case "75" -> "Ngân hàng thanh toán đang bảo trì";
            case "79" -> "Nhập sai mật khẩu thanh toán quá số lần quy định";
            case "99" -> "Lỗi không xác định";
            default -> "Lỗi thanh toán: " + responseCode;
        };
    }
}
