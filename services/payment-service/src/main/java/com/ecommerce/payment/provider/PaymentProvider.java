package com.ecommerce.payment.provider;

import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.provider.dto.PaymentInitResponse;
import com.ecommerce.payment.provider.dto.PaymentQueryResponse;

import java.util.Map;

/**
 * Payment provider interface for different payment gateways
 */
public interface PaymentProvider {

    /**
     * Get the payment method this provider handles
     */
    Payment.PaymentMethod getPaymentMethod();

    /**
     * Initialize a payment and return payment URL or QR code
     */
    PaymentInitResponse initPayment(Payment payment, String clientIp, String returnUrl);

    /**
     * Process callback/webhook from payment provider
     */
    PaymentQueryResponse processCallback(Map<String, String> params);

    /**
     * Verify callback signature
     */
    boolean verifyCallback(Map<String, String> params);
}
