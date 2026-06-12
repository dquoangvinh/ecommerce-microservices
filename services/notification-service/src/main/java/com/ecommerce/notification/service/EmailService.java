package com.ecommerce.notification.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/**
 * Service for sending HTML emails using Thymeleaf templates.
 *
 * Production-ready features:
 * - HTML email templates with Thymeleaf
 * - Async email sending
 * - Configurable sender info
 * - Enable/disable email sending (for local dev)
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;
    private final TemplateEngine templateEngine;

    @Value("${app.email.from:noreply@techhub.com}")
    private String fromEmail;

    @Value("${app.email.from-name:TechHub}")
    private String fromName;

    @Value("${app.email.enabled:false}")
    private boolean emailEnabled;

    @Value("${app.frontend.base-url:http://localhost:3000}")
    private String frontendBaseUrl;

    /**
     * Send password reset email.
     *
     * @param to User's email address
     * @param username User's username
     * @param firstName User's first name (may be null)
     * @param resetToken The password reset token
     */
    @Async
    public void sendPasswordResetEmail(String to, String username, String firstName, String resetToken) {
        log.info("Sending password reset email to: {}", to);

        String resetLink = frontendBaseUrl + "/reset-password?token=" + resetToken;
        String displayName = resolveDisplayName(firstName, username, to);

        Context context = new Context();
        context.setVariable("displayName", displayName);
        context.setVariable("resetLink", resetLink);
        context.setVariable("expirationHours", 1);

        String subject = "Đặt lại mật khẩu - TechHub";
        String htmlContent = templateEngine.process("password-reset", context);

        String plainText = "Xin chào " + displayName + ",\n\n"
                + "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.\n"
                + "Nhấn vào liên kết sau để tạo mật khẩu mới:\n"
                + resetLink + "\n\n"
                + "Liên kết hết hạn sau 1 giờ.\n"
                + "Nếu bạn không yêu cầu, hãy bỏ qua email này.\n\n"
                + "---\nTechHub | support@techhub.com";

        sendHtmlEmail(to, subject, htmlContent, plainText);
    }

    /**
     * Send welcome email after successful registration/verification.
     *
     * @param to User's email address
     * @param username User's username
     * @param firstName User's first name (may be null)
     */
    @Async
    public void sendWelcomeEmail(String to, String username, String firstName) {
        log.info("Sending welcome email to: {}", to);

        String displayName = resolveDisplayName(firstName, username, to);
        String shopLink = frontendBaseUrl + "/products";

        Context context = new Context();
        context.setVariable("displayName", displayName);
        context.setVariable("shopLink", shopLink);

        String subject = "Chào mừng bạn đến với TechHub!";
        String htmlContent = templateEngine.process("welcome", context);

        String plainText = "Xin chào " + displayName + ",\n\n"
                + "Chào mừng bạn đến với TechHub! Tài khoản của bạn đã sẵn sàng.\n\n"
                + "Bạn có thể:\n"
                + "- Khám phá sản phẩm công nghệ mới nhất\n"
                + "- Hoàn thiện hồ sơ và thêm địa chỉ giao hàng\n"
                + "- Nhận gợi ý sản phẩm thông minh từ AI\n\n"
                + "Bắt đầu mua sắm: " + shopLink + "\n\n"
                + "Chúc bạn mua sắm vui vẻ!\n"
                + "Đội ngũ TechHub\n\n"
                + "---\nTechHub | support@techhub.com";

        sendHtmlEmail(to, subject, htmlContent, plainText);
    }

    /**
     * Order item data for the confirmation email template.
     */
    public record OrderItemData(
            String productName,
            String productSku,
            int quantity,
            String unitPriceFormatted,
            String subtotalFormatted
    ) {}

    /**
     * Send order confirmation email with product table.
     *
     * @param to Customer's email address
     * @param orderNumber Order number
     * @param totalAmount Total amount as string (BigDecimal)
     * @param paymentMethod Payment method used
     * @param items List of order items
     */
    @Async
    public CompletableFuture<Void> sendOrderConfirmationEmail(String to, String orderNumber,
                                           String totalAmount, String paymentMethod,
                                           List<OrderItemData> items) {
        log.info("Sending order confirmation email to: {} for order: {}", to, orderNumber);

        String displayName = resolveDisplayName(null, null, to);
        String orderLink = frontendBaseUrl + "/orders/" + orderNumber;
        String totalFormatted = formatVnd(totalAmount);

        Context context = new Context();
        context.setVariable("displayName", displayName);
        context.setVariable("orderNumber", orderNumber);
        context.setVariable("paymentMethod", formatPaymentMethod(paymentMethod));
        context.setVariable("items", items);
        context.setVariable("totalAmountFormatted", totalFormatted);
        context.setVariable("orderLink", orderLink);

        String subject = "Xác nhận đơn hàng " + orderNumber + " - TechHub";
        String htmlContent = templateEngine.process("order-confirmation", context);

        // Build plain text version
        StringBuilder plainText = new StringBuilder();
        plainText.append("Xin chào ").append(displayName).append(",\n\n");
        plainText.append("Đơn hàng của bạn đã được xác nhận!\n\n");
        plainText.append("Mã đơn hàng: ").append(orderNumber).append("\n");
        plainText.append("Thanh toán: ").append(formatPaymentMethod(paymentMethod)).append("\n\n");
        plainText.append("Chi tiết đơn hàng:\n");
        for (OrderItemData item : items) {
            plainText.append("- ").append(item.productName())
                    .append(" (SKU: ").append(item.productSku()).append(")")
                    .append(" x").append(item.quantity())
                    .append(" = ").append(item.subtotalFormatted()).append("\n");
        }
        plainText.append("\nTổng cộng: ").append(totalFormatted).append("\n\n");
        plainText.append("Xem đơn hàng: ").append(orderLink).append("\n\n");
        plainText.append("Cảm ơn bạn đã mua hàng tại TechHub!\n\n");
        plainText.append("---\nTechHub | support@techhub.com");

        sendHtmlEmail(to, subject, htmlContent, plainText.toString());
        return CompletableFuture.completedFuture(null);
    }

    /**
     * Format a BigDecimal string as VND currency.
     */
    public String formatVnd(String amount) {
        try {
            BigDecimal value = new BigDecimal(amount);
            NumberFormat formatter = NumberFormat.getInstance(Locale.of("vi", "VN"));
            formatter.setMaximumFractionDigits(0);
            return formatter.format(value) + " \u20AB";
        } catch (Exception e) {
            return amount + " \u20AB";
        }
    }

    /**
     * Format payment method code to human-readable Vietnamese.
     */
    private String formatPaymentMethod(String method) {
        if (method == null) return "N/A";
        return switch (method.toUpperCase()) {
            case "VNPAY" -> "VNPay";
            case "BANK_TRANSFER" -> "Chuyển khoản";
            case "COD" -> "Thanh toán khi nhận hàng";
            case "MOMO" -> "MoMo";
            case "ZALOPAY" -> "ZaloPay";
            default -> method;
        };
    }

    /**
     * Send order cancellation email.
     *
     * @param to Customer's email address
     * @param orderNumber Order number
     * @param reason Cancellation reason
     */
    @Async
    public CompletableFuture<Void> sendOrderCancellationEmail(String to, String orderNumber, String reason) {
        log.info("Sending order cancellation email to: {} for order: {}", to, orderNumber);

        String displayName = resolveDisplayName(null, null, to);
        String orderLink = frontendBaseUrl + "/orders/" + orderNumber;

        Context context = new Context();
        context.setVariable("displayName", displayName);
        context.setVariable("orderNumber", orderNumber);
        context.setVariable("reason", reason);
        context.setVariable("orderLink", orderLink);

        String subject = "Đơn hàng " + orderNumber + " đã bị hủy - TechHub";
        String htmlContent = templateEngine.process("order-cancellation", context);

        String plainText = "Xin chào " + displayName + ",\n\n"
                + "Đơn hàng " + orderNumber + " đã bị hủy.\n\n"
                + "Lý do: " + reason + "\n\n"
                + "Xem chi tiết: " + orderLink + "\n\n"
                + "Nếu bạn có thắc mắc, vui lòng liên hệ bộ phận hỗ trợ.\n\n"
                + "---\nTechHub | support@techhub.com";

        sendHtmlEmail(to, subject, htmlContent, plainText);
        return CompletableFuture.completedFuture(null);
    }

    /**
     * Send generic HTML email using a template.
     *
     * @param to Recipient email
     * @param subject Email subject
     * @param templateName Thymeleaf template name
     * @param variables Template variables
     */
    @Async
    public void sendTemplatedEmail(String to, String subject, String templateName, Map<String, Object> variables) {
        Context context = new Context();
        variables.forEach(context::setVariable);

        String htmlContent = templateEngine.process(templateName, context);
        sendHtmlEmail(to, subject, htmlContent, null);
    }

    /**
     * Resolve display name with fallback chain: firstName -> username -> email local part.
     */
    private String resolveDisplayName(String firstName, String username, String email) {
        if (firstName != null && !firstName.isBlank()) {
            return firstName;
        }
        if (username != null && !username.isBlank()) {
            return username;
        }
        if (email != null && email.contains("@")) {
            return email.substring(0, email.indexOf('@'));
        }
        return "bạn";
    }

    /**
     * Send HTML email with optional plain text fallback.
     *
     * @param to Recipient email
     * @param subject Email subject
     * @param htmlContent HTML content
     * @param plainText Plain text fallback (null to send HTML only)
     */
    private void sendHtmlEmail(String to, String subject, String htmlContent, String plainText) {
        if (!emailEnabled) {
            log.info("Email sending is disabled. Would send to: {} with subject: {}", to, subject);
            log.debug("Email content:\n{}", htmlContent);
            return;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                    message,
                    MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                    StandardCharsets.UTF_8.name()
            );

            helper.setFrom(fromEmail, fromName);
            helper.setTo(to);
            helper.setSubject(subject);

            if (plainText != null) {
                helper.setText(plainText, htmlContent);
            } else {
                helper.setText(htmlContent, true);
            }

            mailSender.send(message);
            log.info("Email sent successfully to: {}", to);

        } catch (MessagingException e) {
            log.error("Failed to send email to: {}", to, e);
            throw new RuntimeException("Failed to send email", e);
        } catch (Exception e) {
            log.error("Unexpected error sending email to: {}", to, e);
            throw new RuntimeException("Failed to send email", e);
        }
    }
}
