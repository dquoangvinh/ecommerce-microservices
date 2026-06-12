package com.ecommerce.payment.provider;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.payment.model.entity.Payment;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Factory for retrieving payment providers based on payment method.
 * Uses Spring's dependency injection to collect all PaymentProvider implementations.
 */
@Component
@Slf4j
public class PaymentProviderFactory {

    private final Map<Payment.PaymentMethod, PaymentProvider> providers;

    public PaymentProviderFactory(List<PaymentProvider> providerList) {
        providers = new EnumMap<>(Payment.PaymentMethod.class);

        for (PaymentProvider provider : providerList) {
            providers.put(provider.getPaymentMethod(), provider);
            log.info("Registered payment provider: {} -> {}",
                    provider.getPaymentMethod(), provider.getClass().getSimpleName());
        }

        log.info("Total payment providers registered: {}", providers.size());
    }

    /**
     * Get payment provider for the specified payment method
     *
     * @param method The payment method
     * @return The corresponding payment provider
     * @throws BusinessException if no provider is found for the method
     */
    public PaymentProvider getProvider(Payment.PaymentMethod method) {
        PaymentProvider provider = providers.get(method);
        if (provider == null) {
            throw new BusinessException("Payment method not supported: " + method);
        }
        return provider;
    }

    /**
     * Check if a payment method is supported
     *
     * @param method The payment method to check
     * @return true if the method is supported
     */
    public boolean isSupported(Payment.PaymentMethod method) {
        return providers.containsKey(method);
    }

    /**
     * Get all supported payment methods
     *
     * @return List of supported payment methods
     */
    public List<Payment.PaymentMethod> getSupportedMethods() {
        return List.copyOf(providers.keySet());
    }
}
