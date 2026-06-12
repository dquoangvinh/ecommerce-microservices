package com.ecommerce.notification.event;

import com.ecommerce.notification.model.entity.Notification;
import com.ecommerce.notification.service.EmailService;
import com.ecommerce.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Kafka consumer for notification-related events.
 * Listens to notification.request, order.created, order.cancelled, user.created, and user.password-reset topics.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationEventConsumer {
    private final NotificationService notificationService;
    private final EmailService emailService;

    /**
     * Handle direct notification requests.
     * Event payload must include: userId, type, message, email (or recipient)
     */
    @KafkaListener(topics = "notification.request", groupId = "notification-service")
    public void handleNotificationRequest(Map<String, Object> event) {
        log.info("Received notification request: {}", event);

        try {
            UUID userId = UUID.fromString((String) event.get("userId"));
            String type = (String) event.get("type");
            String message = (String) event.get("message");

            // Extract email from event payload - required field
            String email = extractEmail(event);
            if (email == null) {
                log.error("Missing email/recipient in notification request for userId: {}. Event: {}", userId, event);
                return;
            }

            String subject = event.containsKey("subject")
                    ? (String) event.get("subject")
                    : "TechHub Notification";

            notificationService.recordNotification(
                    userId,
                    Notification.NotificationType.valueOf(type),
                    email,
                    subject,
                    message
            );
        } catch (Exception e) {
            log.error("Error processing notification request: {}", event, e);
        }
    }

    /**
     * Handle order created events for sending confirmation emails.
     *
     * Event payload (from OrderSagaOrchestrator.completeSaga):
     * - userId, orderNumber, userEmail, totalAmount, currency, paymentMethod
     * - items: [{productId, productName, productSku, quantity, unitPrice}]
     */
    @KafkaListener(topics = "order.created", groupId = "notification-service")
    @SuppressWarnings("unchecked")
    public void handleOrderCreated(Map<String, Object> event) {
        log.info("Received order created event: {}", event);

        try {
            UUID userId = UUID.fromString((String) event.get("userId"));
            String orderNumber = (String) event.get("orderNumber");

            // Extract email from event payload - required field
            String email = extractEmail(event);
            if (email == null) {
                log.error("Missing email in order.created event for userId: {}, orderNumber: {}. " +
                        "Order service must include userEmail in the event payload.", userId, orderNumber);
                return;
            }

            String totalAmount = event.containsKey("totalAmount")
                    ? event.get("totalAmount").toString()
                    : "0";
            String paymentMethod = (String) event.get("paymentMethod");

            // Parse order items from event
            List<EmailService.OrderItemData> itemDataList = new ArrayList<>();
            Object itemsObj = event.get("items");
            if (itemsObj instanceof List<?> rawItems) {
                for (Object rawItem : rawItems) {
                    if (rawItem instanceof Map<?, ?> itemMap) {
                        String productName = itemMap.get("productName") != null
                                ? itemMap.get("productName").toString() : "N/A";
                        String productSku = itemMap.get("productSku") != null
                                ? itemMap.get("productSku").toString() : "";
                        int quantity = itemMap.get("quantity") != null
                                ? ((Number) itemMap.get("quantity")).intValue() : 1;
                        String unitPrice = itemMap.get("unitPrice") != null
                                ? itemMap.get("unitPrice").toString() : "0";

                        BigDecimal price = new BigDecimal(unitPrice);
                        BigDecimal subtotal = price.multiply(BigDecimal.valueOf(quantity));

                        itemDataList.add(new EmailService.OrderItemData(
                                productName,
                                productSku,
                                quantity,
                                emailService.formatVnd(unitPrice),
                                emailService.formatVnd(subtotal.toPlainString())
                        ));
                    }
                }
            }

            // Send email; record the TRUE outcome only AFTER the async SMTP send
            // completes. Status must reflect reality — no optimistic SENT (Bug B).
            final UUID uid = userId;
            final String to = email;
            final String ord = orderNumber;
            final String subject = "Xác nhận đơn hàng " + ord + " - TechHub";
            emailService.sendOrderConfirmationEmail(email, orderNumber, totalAmount, paymentMethod, itemDataList)
                    .whenComplete((unused, ex) -> {
                        if (ex == null) {
                            notificationService.recordNotification(uid,
                                    Notification.NotificationType.ORDER_CONFIRMATION, to, subject,
                                    "Order confirmation email sent");
                            log.info("Order confirmation email SENT for order: {} to: {}", ord, to);
                        } else {
                            Throwable cause = ex.getCause() != null ? ex.getCause() : ex;
                            notificationService.recordFailedNotification(uid,
                                    Notification.NotificationType.ORDER_CONFIRMATION, to, subject,
                                    cause.getMessage());
                            log.error("Order confirmation email FAILED for order: {} to: {}", ord, to, cause);
                        }
                    });
        } catch (Exception e) {
            log.error("Error processing order created event: {}", event, e);
        }
    }

    /**
     * Handle order cancelled events for sending cancellation emails.
     *
     * Event payload (from SagaStepExecutor.compensate):
     * - userId, orderNumber, userEmail, reason, cancelledAt
     */
    @KafkaListener(topics = "order.cancelled", groupId = "notification-service")
    public void handleOrderCancelled(Map<String, Object> event) {
        log.info("Received order cancelled event: {}", event);

        try {
            UUID userId = UUID.fromString((String) event.get("userId"));
            String orderNumber = (String) event.get("orderNumber");

            String email = extractEmail(event);
            if (email == null) {
                log.error("Missing email in order.cancelled event for userId: {}, orderNumber: {}.",
                        userId, orderNumber);
                return;
            }

            String reason = event.containsKey("reason")
                    ? (String) event.get("reason")
                    : "Không xác định";

            final UUID cuid = userId;
            final String cto = email;
            final String cord = orderNumber;
            final String creason = reason;
            final String csubject = "Đơn hàng " + cord + " đã bị hủy - TechHub";
            emailService.sendOrderCancellationEmail(email, orderNumber, reason)
                    .whenComplete((unused, ex) -> {
                        if (ex == null) {
                            notificationService.recordNotification(cuid,
                                    Notification.NotificationType.ORDER_CANCELLED, cto, csubject,
                                    "Order cancellation email sent. Reason: " + creason);
                            log.info("Order cancellation email SENT for order: {} to: {}", cord, cto);
                        } else {
                            Throwable cause = ex.getCause() != null ? ex.getCause() : ex;
                            notificationService.recordFailedNotification(cuid,
                                    Notification.NotificationType.ORDER_CANCELLED, cto, csubject,
                                    cause.getMessage());
                            log.error("Order cancellation email FAILED for order: {} to: {}", cord, cto, cause);
                        }
                    });
        } catch (Exception e) {
            log.error("Error processing order cancelled event: {}", event, e);
        }
    }

    /**
     * Handle user created events for sending welcome emails.
     *
     * Event payload (from user-service UserService.createUser):
     * - userId (String -> UUID)
     * - email (String)
     * - fullName (String, optional)
     * - firstName (String, optional)
     */
    @KafkaListener(topics = "user.created", groupId = "notification-service")
    public void handleUserCreated(Map<String, Object> event) {
        log.info("Received user.created event: {}", event);

        try {
            String userIdStr = (String) event.get("userId");
            String email = (String) event.get("email");
            String fullName = (String) event.get("fullName");
            String firstName = (String) event.get("firstName");

            if (userIdStr == null || email == null) {
                log.error("Missing required fields in user.created event. userId={}, email={}", userIdStr, email);
                return;
            }

            UUID userId = UUID.fromString(userIdStr);

            // Use fullName as username fallback for display name resolution
            String username = (fullName != null && !fullName.isBlank()) ? fullName : null;

            emailService.sendWelcomeEmail(email, username, firstName);

            // Save notification record for audit
            notificationService.recordNotification(
                    userId,
                    Notification.NotificationType.WELCOME,
                    email,
                    "Chào mừng bạn đến với TechHub!",
                    "Welcome email sent"
            );

            log.info("Welcome email queued for user: {} to: {}", userIdStr, email);

        } catch (Exception e) {
            log.error("Error processing user.created event: {}", event, e);
        }
    }

    /**
     * Handle password reset events for sending reset emails.
     *
     * Event payload (from user-service AuthController):
     * - userId (String -> UUID)
     * - username (String)
     * - email (String)
     * - firstName (String, optional)
     * - resetToken (String)
     */
    @KafkaListener(topics = "user.password-reset", groupId = "notification-service")
    public void handlePasswordReset(Map<String, Object> event) {
        log.info("Received user.password-reset event: {}", event);

        try {
            String userIdStr = (String) event.get("userId");
            String username = (String) event.get("username");
            String email = (String) event.get("email");
            String firstName = (String) event.get("firstName");
            String resetToken = (String) event.get("resetToken");

            if (userIdStr == null || username == null || email == null || resetToken == null) {
                log.error("Missing required fields in user.password-reset event. userId={}, username={}, email={}, resetToken={}",
                        userIdStr, username, email, resetToken != null ? "[PRESENT]" : "null");
                return;
            }

            UUID userId = UUID.fromString(userIdStr);

            // Send password reset email via EmailService (HTML template)
            log.info("Sending password reset email to user: {} ({})", username, email);
            emailService.sendPasswordResetEmail(email, username, firstName, resetToken);

            // Save notification record for audit
            notificationService.recordNotification(
                    userId,
                    Notification.NotificationType.PASSWORD_RESET,
                    email,
                    "Đặt lại mật khẩu - TechHub",
                    "Password reset email sent"
            );

            log.info("Password reset email queued for user: {} to: {}", username, email);

        } catch (Exception e) {
            log.error("Error processing user.password-reset event: {}", event, e);
        }
    }

    /**
     * Extract email from event payload.
     * Supports multiple field names: email, userEmail, recipient
     */
    private String extractEmail(Map<String, Object> event) {
        // Try different possible field names for email
        String[] emailFields = {"email", "userEmail", "recipient", "to"};

        for (String field : emailFields) {
            if (event.containsKey(field) && event.get(field) != null) {
                String email = event.get(field).toString().trim();
                if (!email.isEmpty() && email.contains("@")) {
                    return email;
                }
            }
        }

        return null;
    }

}
