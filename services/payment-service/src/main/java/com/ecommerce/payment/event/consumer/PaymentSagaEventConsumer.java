package com.ecommerce.payment.event.consumer;

import com.ecommerce.event.dto.saga.PaymentProcessRequest;
import com.ecommerce.event.dto.saga.PaymentRefundRequest;
import com.ecommerce.payment.model.dto.CreatePaymentRequest;
import com.ecommerce.payment.model.dto.PaymentInitResponseDto;
import com.ecommerce.payment.model.entity.Payment;
import com.ecommerce.payment.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Kafka consumer for handling saga-related payment events.
 *
 * Messages arrive as JSON strings from the outbox publisher.
 * StringJsonMessageConverter (configured in KafkaConfig) auto-converts
 * JSON to the typed parameter based on method signature.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentSagaEventConsumer {

    private final PaymentService paymentService;

    @KafkaListener(topics = "payment.process.request", groupId = "payment-saga")
    public void handlePaymentProcessRequest(PaymentProcessRequest event) {
        log.info("Received payment process request: orderId={}, amount={}, method={}",
                event.getOrderId(), event.getAmount(), event.getMethod());

        String orderId = event.getOrderId().toString();

        try {
            CreatePaymentRequest request = CreatePaymentRequest.builder()
                    .orderId(UUID.fromString(orderId))
                    .userId(UUID.fromString(event.getUserId().toString()))
                    .amount(new BigDecimal(event.getAmount().toString()))
                    .currency(event.getCurrency().toString())
                    .method(Payment.PaymentMethod.valueOf(event.getMethod().toString()))
                    .build();

            PaymentInitResponseDto initResult = paymentService.initializePaymentForSaga(request, "saga-internal");

            log.info("Payment saga response sent: orderId={}, paymentId={}, success={}",
                    orderId, initResult.getPaymentId(), initResult.isSuccess());

        } catch (Exception e) {
            log.error("Failed to process payment for order: {} - {}", orderId, e.getMessage());
            paymentService.publishSagaPaymentFailure(orderId, e.getMessage());
        }
    }

    @KafkaListener(topics = "payment.refund.request", groupId = "payment-saga")
    public void handlePaymentRefundRequest(PaymentRefundRequest event) {
        String orderId = event.getOrderId();
        log.info("Received payment refund request: orderId={}, reason={}", orderId, event.getReason());

        paymentService.refundPaymentForSaga(orderId, event.getReason());
    }

}
