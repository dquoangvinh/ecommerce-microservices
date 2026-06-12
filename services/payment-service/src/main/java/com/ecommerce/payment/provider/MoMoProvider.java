package com.ecommerce.payment.provider;

import com.ecommerce.payment.config.MoMoConfig;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * MoMo payment provider using MoMo API v2.
 * <a href="https://developers.momo.vn/v3/docs/payment/api/wallet/onetime">MoMo Docs</a>
 *
 * Supported request types:
 * - captureWallet: MoMo e-wallet payment
 * - payWithATM: ATM card via MoMo gateway
 * - payWithCC: Visa/Mastercard/JCB via MoMo
 * - payWithMethod: User selects at MoMo gateway (recommended)
 */
@Component
@Slf4j
public class MoMoProvider implements PaymentProvider {

    private final MoMoConfig moMoConfig;
    private final RestClient restClient;

    public MoMoProvider(MoMoConfig moMoConfig, RestClient.Builder restClientBuilder) {
        this.moMoConfig = moMoConfig;
        this.restClient = restClientBuilder
                .baseUrl(moMoConfig.getBaseUrl() != null ? moMoConfig.getBaseUrl() : "https://test-payment.momo.vn/v2/gateway/api")
                .build();
    }

    @Override
    public Payment.PaymentMethod getPaymentMethod() {
        return Payment.PaymentMethod.MOMO;
    }

    @Override
    public PaymentInitResponse initPayment(Payment payment, String clientIp, String returnUrl) {
        try {
            String orderId = payment.getId().toString().replace("-", "").substring(0, 20);
            String requestId = UUID.randomUUID().toString();
            long amount = payment.getAmount().longValue(); // MoMo uses integer VND

            String redirectUrl = returnUrl != null ? returnUrl : moMoConfig.getReturnUrl();
            String ipnUrl = moMoConfig.getIpnUrl();
            String orderInfo = "Thanh toán đơn hàng " + payment.getOrderId();
            String extraData = ""; // Base64-encoded JSON if needed

            // Build signature: alphabetical order of keys
            // accessKey, amount, extraData, ipnUrl, orderId, orderInfo, partnerCode, redirectUrl, requestId, requestType
            String rawSignature = "accessKey=" + moMoConfig.getAccessKey()
                    + "&amount=" + amount
                    + "&extraData=" + extraData
                    + "&ipnUrl=" + ipnUrl
                    + "&orderId=" + orderId
                    + "&orderInfo=" + orderInfo
                    + "&partnerCode=" + moMoConfig.getPartnerCode()
                    + "&redirectUrl=" + redirectUrl
                    + "&requestId=" + requestId
                    + "&requestType=payWithMethod";

            String signature = MoMoSignatureUtil.sign(moMoConfig.getSecretKey(), rawSignature);

            MoMoCreateRequest request = MoMoCreateRequest.builder()
                    .partnerCode(moMoConfig.getPartnerCode())
                    .requestId(requestId)
                    .amount(amount)
                    .orderId(orderId)
                    .orderInfo(orderInfo)
                    .redirectUrl(redirectUrl)
                    .ipnUrl(ipnUrl)
                    .requestType("payWithMethod")
                    .extraData(extraData)
                    .lang("vi")
                    .autoCapture(true)
                    .signature(signature)
                    .build();

            log.info("MoMo create payment request: orderId={}, amount={}", orderId, amount);

            MoMoCreateResponse response = restClient.post()
                    .uri("/create")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(MoMoCreateResponse.class);

            if (response == null) {
                return PaymentInitResponse.failure("MOMO_ERROR", "Null response from MoMo");
            }

            if (response.getResultCode() == 0) {
                log.info("MoMo payment created: orderId={}, payUrl={}", orderId, response.getPayUrl());

                return PaymentInitResponse.builder()
                        .success(true)
                        .transactionId(orderId)
                        .paymentUrl(response.getPayUrl())
                        .qrCodeUrl(response.getQrCodeUrl())
                        .expiredAt(Instant.now().plusSeconds(moMoConfig.getExpireMinutes() * 60L))
                        .build();
            } else {
                log.error("MoMo payment creation failed: resultCode={}, message={}",
                        response.getResultCode(), response.getMessage());
                return PaymentInitResponse.failure(
                        "MOMO_" + response.getResultCode(),
                        response.getMessage()
                );
            }
        } catch (Exception e) {
            log.error("Failed to create MoMo payment for order: {}", payment.getOrderId(), e);
            return PaymentInitResponse.failure("MOMO_ERROR", e.getMessage());
        }
    }

    @Override
    public PaymentQueryResponse processCallback(Map<String, String> params) {
        String orderId = params.get("orderId");
        String resultCodeStr = params.get("resultCode");
        String transId = params.get("transId");
        String amountStr = params.get("amount");
        String message = params.get("message");

        int resultCode;
        try {
            resultCode = resultCodeStr != null ? Integer.parseInt(resultCodeStr) : -1;
        } catch (NumberFormatException e) {
            log.warn("Invalid MoMo resultCode: {}", resultCodeStr);
            resultCode = -1;
        }
        Payment.PaymentStatus status = mapResultCodeToStatus(resultCode);

        PaymentQueryResponse.PaymentQueryResponseBuilder builder = PaymentQueryResponse.builder()
                .transactionId(orderId)
                .providerTransactionId(transId)
                .rawResponse(params.toString());

        if (amountStr != null) {
            builder.paidAmount(new BigDecimal(amountStr));
        }

        if (resultCode == 0) {
            return builder
                    .success(true)
                    .status(Payment.PaymentStatus.COMPLETED)
                    .paidAt(Instant.now())
                    .build();
        } else {
            return builder
                    .success(false)
                    .status(status)
                    .errorCode("MOMO_" + resultCode)
                    .errorMessage(message != null ? message : getMoMoErrorMessage(resultCode))
                    .build();
        }
    }

    @Override
    public boolean verifyCallback(Map<String, String> params) {
        String receivedSignature = params.get("signature");
        if (receivedSignature == null) {
            return false;
        }

        // MoMo IPN signature fields (alphabetical):
        // accessKey, amount, extraData, message, orderId, orderInfo, orderType,
        // partnerCode, payType, requestId, responseTime, resultCode, transId
        String rawSignature = "accessKey=" + moMoConfig.getAccessKey()
                + "&amount=" + params.getOrDefault("amount", "")
                + "&extraData=" + params.getOrDefault("extraData", "")
                + "&message=" + params.getOrDefault("message", "")
                + "&orderId=" + params.getOrDefault("orderId", "")
                + "&orderInfo=" + params.getOrDefault("orderInfo", "")
                + "&orderType=" + params.getOrDefault("orderType", "")
                + "&partnerCode=" + params.getOrDefault("partnerCode", "")
                + "&payType=" + params.getOrDefault("payType", "")
                + "&requestId=" + params.getOrDefault("requestId", "")
                + "&responseTime=" + params.getOrDefault("responseTime", "")
                + "&resultCode=" + params.getOrDefault("resultCode", "")
                + "&transId=" + params.getOrDefault("transId", "");

        String calculatedSignature = MoMoSignatureUtil.sign(moMoConfig.getSecretKey(), rawSignature);
        return calculatedSignature.equals(receivedSignature);
    }

    private Payment.PaymentStatus mapResultCodeToStatus(int resultCode) {
        return switch (resultCode) {
            case 0 -> Payment.PaymentStatus.COMPLETED;
            case 1000 -> Payment.PaymentStatus.PENDING;   // Transaction initiated
            case 1001 -> Payment.PaymentStatus.FAILED;     // Failed (insufficient funds, etc.)
            case 1002 -> Payment.PaymentStatus.FAILED;     // Transaction rejected
            case 1003 -> Payment.PaymentStatus.CANCELLED;  // Cancelled
            case 1004 -> Payment.PaymentStatus.FAILED;     // Amount limit exceeded
            case 1005 -> Payment.PaymentStatus.FAILED;     // URL or QR expired
            case 1006 -> Payment.PaymentStatus.FAILED;     // User denied
            default -> Payment.PaymentStatus.FAILED;
        };
    }

    private String getMoMoErrorMessage(int resultCode) {
        return switch (resultCode) {
            case 1000 -> "Giao dịch đang được khởi tạo";
            case 1001 -> "Giao dịch thất bại do tài khoản không đủ số dư";
            case 1002 -> "Giao dịch bị từ chối bởi nhà phát hành";
            case 1003 -> "Giao dịch đã bị hủy";
            case 1004 -> "Giao dịch thất bại do vượt quá hạn mức";
            case 1005 -> "Liên kết thanh toán đã hết hạn";
            case 1006 -> "Người dùng từ chối xác nhận thanh toán";
            case 4001 -> "Giao dịch bị hạn chế do người dùng chưa hoàn tất xác thực";
            case 4100 -> "Giao dịch thất bại do người dùng không đăng nhập thành công";
            default -> "Lỗi thanh toán MoMo: " + resultCode;
        };
    }
}
