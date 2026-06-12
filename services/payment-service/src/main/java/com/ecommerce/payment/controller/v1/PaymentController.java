package com.ecommerce.payment.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.payment.model.dto.CreatePaymentRequest;
import com.ecommerce.payment.model.dto.PaymentDto;
import com.ecommerce.payment.model.dto.PaymentInitResponseDto;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.service.PaymentService;
import com.ecommerce.security.util.AuthenticationUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * REST Controller for Payment operations
 * Endpoints: /api/v1/payments
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    /**
     * Initialize a new payment
     * Returns payment URL or QR code for user to complete payment
     */
    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ApiResponse<PaymentInitResponseDto>> initializePayment(
            @Valid @RequestBody CreatePaymentRequest request,
            HttpServletRequest httpRequest) {
        log.info("REST request to initialize payment for order: {}, method: {}",
                request.getOrderId(), request.getMethod());

        String clientIp = getClientIp(httpRequest);
        PaymentInitResponseDto response = paymentService.initializePayment(request, clientIp);

        if (response.isSuccess()) {
            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(ApiResponse.success(response, "Payment initialized successfully"));
        } else {
            return ResponseEntity
                    .status(HttpStatus.BAD_REQUEST)
                    .body(ApiResponse.error(response.getErrorMessage()));
        }
    }

    /**
     * Get payment by ID
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ApiResponse<PaymentDto>> getPaymentById(
            @PathVariable UUID id, Authentication auth) {
        log.debug("REST request to get payment: {}", id);
        if (AuthenticationUtils.isAdmin(auth)) {
            PaymentDto payment = paymentService.getPaymentDtoById(id);
            return ResponseEntity.ok(ApiResponse.success(payment));
        }
        UUID userId = AuthenticationUtils.extractUserId(auth);
        PaymentDto payment = paymentService.getPaymentDtoById(userId, id);
        return ResponseEntity.ok(ApiResponse.success(payment));
    }

    /**
     * Get payment by order ID
     */
    @GetMapping("/order/{orderId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'USER')")
    public ResponseEntity<ApiResponse<PaymentDto>> getPaymentByOrderId(
            @PathVariable UUID orderId, Authentication auth) {
        log.debug("REST request to get payment by order: {}", orderId);
        if (AuthenticationUtils.isAdmin(auth)) {
            PaymentDto payment = paymentService.getPaymentDtoByOrderId(orderId);
            return ResponseEntity.ok(ApiResponse.success(payment));
        }
        UUID userId = AuthenticationUtils.extractUserId(auth);
        PaymentDto payment = paymentService.getPaymentDtoByOrderId(userId, orderId);
        return ResponseEntity.ok(ApiResponse.success(payment));
    }

    /**
     * Get all payments (admin only)
     */
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Page<PaymentDto>>> getAllPayments(
            @RequestParam(required = false) String status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        log.debug("REST request to get all payments: status={}, page={}, size={}",
                status, pageable.getPageNumber(), pageable.getPageSize());
        Page<PaymentDto> payments = paymentService.getAllPayments(status, pageable);
        return ResponseEntity.ok(ApiResponse.success(payments));
    }

    /**
     * Get supported payment methods
     */
    @GetMapping("/methods")
    public ResponseEntity<ApiResponse<List<Payment.PaymentMethod>>> getSupportedMethods() {
        List<Payment.PaymentMethod> methods = paymentService.getSupportedPaymentMethods();
        return ResponseEntity.ok(ApiResponse.success(methods));
    }

    /**
     * Extract client IP from request, handling proxies
     */
    private String getClientIp(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isEmpty()) {
            return xForwardedFor.split(",")[0].trim();
        }
        String xRealIp = request.getHeader("X-Real-IP");
        if (xRealIp != null && !xRealIp.isEmpty()) {
            return xRealIp;
        }
        return request.getRemoteAddr();
    }
}
