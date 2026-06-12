package com.ecommerce.payment.controller.v1;

import com.ecommerce.payment.model.dto.PaymentDto;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * Webhook Controller for Payment Provider Callbacks
 *
 * These endpoints receive callbacks/IPNs from payment providers.
 * They are PUBLIC (no authentication) because payment providers
 * need to call them directly. Signature verification is done
 * inside each provider's verifyCallback method.
 *
 * Endpoints: /api/v1/webhooks
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/webhooks")
@RequiredArgsConstructor
public class PaymentWebhookController {

    private final PaymentService paymentService;

    /**
     * VNPay callback (return URL and IPN)
     * VNPay redirects user here after payment, also sends IPN
     */
    @GetMapping("/vnpay")
    public ResponseEntity<Map<String, Object>> vnpayCallback(@RequestParam Map<String, String> params) {
        log.info("VNPay callback received: vnp_TxnRef={}, vnp_ResponseCode={}",
                params.get("vnp_TxnRef"), params.get("vnp_ResponseCode"));

        try {
            PaymentDto payment = paymentService.processCallback(Payment.PaymentMethod.VNPAY, params);

            Map<String, Object> response = new HashMap<>();
            response.put("RspCode", "00");
            response.put("Message", "Confirm Success");

            log.info("VNPay callback processed successfully: paymentId={}, status={}",
                    payment.getId(), payment.getStatus());

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            log.error("VNPay callback processing failed", e);

            Map<String, Object> response = new HashMap<>();
            response.put("RspCode", "99");
            response.put("Message", "Unknown error");

            return ResponseEntity.ok(response);
        }
    }

    /**
     * VNPay IPN (Instant Payment Notification)
     * VNPay sends payment status updates here
     */
    @PostMapping("/vnpay/ipn")
    public ResponseEntity<Map<String, Object>> vnpayIpn(@RequestParam Map<String, String> params) {
        log.info("VNPay IPN received: vnp_TxnRef={}", params.get("vnp_TxnRef"));
        return vnpayCallback(params);
    }

    /**
     * MoMo IPN (Instant Payment Notification)
     * MoMo sends payment status updates here
     */
    @PostMapping("/momo")
    public ResponseEntity<Void> momoCallback(@RequestBody Map<String, String> params) {
        log.info("MoMo callback received: orderId={}, resultCode={}",
                params.get("orderId"), params.get("resultCode"));

        try {
            paymentService.processCallback(Payment.PaymentMethod.MOMO, params);
            return ResponseEntity.noContent().build();
        } catch (Exception e) {
            log.error("MoMo callback processing failed", e);
            return ResponseEntity.noContent().build();
        }
    }

    /**
     * SePay automatic webhook for bank transfer verification.
     * SePay sends transaction data when money is received in our bank account.
     * Authentication: SePay sends API key in "Authorization: Apikey YOUR_KEY" header.
     * Response: SePay expects {"success": true} with HTTP 200.
     */
    @PostMapping("/sepay")
    public ResponseEntity<Map<String, Object>> sepayCallback(
            @RequestBody Map<String, String> params,
            @RequestHeader(value = "Authorization", required = false) String authorization) {

        log.info("SePay webhook received: id={}, content={}, transferAmount={}",
                params.get("id"), params.get("content"), params.get("transferAmount"));

        // Inject source and API key into params for provider verification
        params.put("source", "SEPAY");
        if (authorization != null && authorization.startsWith("Apikey ")) {
            params.put("_sepayApiKey", authorization.substring("Apikey ".length()));
        }

        try {
            paymentService.processCallback(Payment.PaymentMethod.BANK_TRANSFER, params);
            return ResponseEntity.ok(Map.of("success", true));
        } catch (Exception e) {
            log.error("SePay webhook processing failed", e);
            // Still return 200 + success:true to prevent SePay from retrying
            // if the error is non-transient (e.g. no matching payment)
            return ResponseEntity.ok(Map.of("success", true));
        }
    }

    /**
     * Bank Transfer admin confirmation webhook (fallback).
     * Called by admin dashboard to manually confirm a bank transfer.
     */
    @PostMapping("/bank-transfer")
    public ResponseEntity<Map<String, Object>> bankTransferCallback(@RequestBody Map<String, String> params) {
        log.info("Bank transfer admin callback: transactionId={}", params.get("transactionId"));

        // Default source to ADMIN if not provided
        params.putIfAbsent("source", "ADMIN");

        try {
            PaymentDto payment = paymentService.processCallback(Payment.PaymentMethod.BANK_TRANSFER, params);

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("paymentId", payment.getId());
            response.put("status", payment.getStatus());

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            log.error("Bank transfer callback processing failed", e);

            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("error", e.getMessage());

            return ResponseEntity.badRequest().body(response);
        }
    }

    /**
     * COD confirmation webhook
     * Called by delivery system to confirm cash collection
     */
    @PostMapping("/cod")
    public ResponseEntity<Map<String, Object>> codCallback(@RequestBody Map<String, String> params) {
        log.info("COD callback received: transactionId={}, status={}",
                params.get("transactionId"), params.get("status"));

        try {
            PaymentDto payment = paymentService.processCallback(Payment.PaymentMethod.COD, params);

            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("paymentId", payment.getId());
            response.put("status", payment.getStatus());

            log.info("COD callback processed: paymentId={}, status={}",
                    payment.getId(), payment.getStatus());

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            log.error("COD callback processing failed", e);

            Map<String, Object> response = new HashMap<>();
            response.put("success", false);
            response.put("error", e.getMessage());

            return ResponseEntity.badRequest().body(response);
        }
    }

}
