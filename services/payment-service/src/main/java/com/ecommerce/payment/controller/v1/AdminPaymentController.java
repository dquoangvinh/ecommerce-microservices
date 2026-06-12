package com.ecommerce.payment.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.payment.model.dto.RefundDto;
import com.ecommerce.payment.model.dto.RefundRequest;
import com.ecommerce.payment.service.PaymentService;
import com.ecommerce.security.util.AuthenticationUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Admin REST Controller for Payment management.
 * Endpoints: /api/v1/admin/payments
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/admin/payments")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminPaymentController {

    private final PaymentService paymentService;

    /**
     * Refund a completed payment.
     * Creates a Refund record, updates Payment status to REFUNDED,
     * and publishes payment.refund.response event.
     *
     * In production, this would also call the provider's refund API
     * (VNPay vnp_Command=refund, MoMo /api/refund/do-refund).
     */
    @PostMapping("/{paymentId}/refund")
    public ResponseEntity<ApiResponse<RefundDto>> refundPayment(
            @PathVariable UUID paymentId,
            @Valid @RequestBody RefundRequest request,
            Authentication auth) {

        String adminId = AuthenticationUtils.extractUserId(auth).toString();
        log.info("Admin refund request: paymentId={}, reason={}, by={}",
                paymentId, request.getReason(), adminId);

        RefundDto refund = paymentService.refundPayment(paymentId, request, adminId);
        return ResponseEntity.ok(ApiResponse.success(refund, "Payment refunded successfully"));
    }

    /**
     * Get refund history for a payment.
     */
    @GetMapping("/{paymentId}/refunds")
    public ResponseEntity<ApiResponse<List<RefundDto>>> getRefunds(@PathVariable UUID paymentId) {
        List<RefundDto> refunds = paymentService.getRefundsByPaymentId(paymentId);
        return ResponseEntity.ok(ApiResponse.success(refunds));
    }

    /**
     * Get payment method breakdown stats (count + revenue per method).
     */
    @GetMapping("/stats/methods")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getPaymentMethodStats() {
        List<Map<String, Object>> stats = paymentService.getPaymentMethodStats();
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

}
