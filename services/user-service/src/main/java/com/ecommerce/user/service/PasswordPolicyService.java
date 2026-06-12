package com.ecommerce.user.service;

import com.ecommerce.user.config.PasswordPolicyProperties;
import com.ecommerce.user.model.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatusCode;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Service for validating passwords against security policies.
 *
 * Features:
 * - Complexity validation (length, character types)
 * - Breached password check (Have I Been Pwned API with k-Anonymity)
 * - Context-aware validation (prevent username/email in password)
 * - Strength estimation
 *
 * @see <a href="https://pages.nist.gov/800-63-3/sp800-63b.html">NIST SP 800-63B</a>
 * @see <a href="https://haveibeenpwned.com/API/v3#PwnedPasswords">HIBP Pwned Passwords API</a>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PasswordPolicyService {

    private final PasswordPolicyProperties policy;
    private final PasswordEncoder passwordEncoder;

    // Have I Been Pwned Passwords API
    private static final String HIBP_API_URL = "https://api.pwnedpasswords.com/range/";
    private static final int HIBP_BREACH_THRESHOLD = 0; // Any appearance is a breach

    // Character class patterns
    private static final Pattern UPPERCASE_PATTERN = Pattern.compile("[A-Z]");
    private static final Pattern LOWERCASE_PATTERN = Pattern.compile("[a-z]");
    private static final Pattern DIGIT_PATTERN = Pattern.compile("[0-9]");
    private static final Pattern SPECIAL_CHAR_PATTERN = Pattern.compile("[!@#$%^&*()_+\\-=\\[\\]{}|;':\",./<>?\\\\`~]");

    // RestClient for HIBP API calls
    private final RestClient restClient = RestClient.builder()
            .defaultHeader("User-Agent", "ecommerce-user-service")
            .defaultHeader("Add-Padding", "true") // Enhanced privacy
            .build();

    /**
     * Validation result containing all policy violations.
     */
    public record ValidationResult(
        boolean valid,
        List<String> violations,
        int strengthScore,
        String strengthLabel
    ) {
        public static ValidationResult success(int strengthScore, String strengthLabel) {
            return new ValidationResult(true, List.of(), strengthScore, strengthLabel);
        }

        public static ValidationResult failure(List<String> violations, int strengthScore, String strengthLabel) {
            return new ValidationResult(false, violations, strengthScore, strengthLabel);
        }
    }

    /**
     * Validate a password against all policy rules.
     *
     * @param password The plaintext password to validate
     * @param user The user (for context-aware validation)
     * @return ValidationResult with all violations
     */
    public ValidationResult validatePassword(String password, User user) {
        return validatePassword(password, user.getUsername(), user.getEmail(), user.getId() != null ? user.getId().toString() : null);
    }

    /**
     * Validate a password against all policy rules.
     *
     * @param password The plaintext password to validate
     * @param username Username to check against
     * @param email Email to check against
     * @param userId User ID for password history check (null for new users)
     * @return ValidationResult with all violations
     */
    public ValidationResult validatePassword(String password, String username, String email, String userId) {
        List<String> violations = new ArrayList<>();

        // Basic validation
        if (password == null || password.isEmpty()) {
            return ValidationResult.failure(List.of("Password is required"), 0, "Invalid");
        }

        // Length validation
        if (password.length() < policy.getMinLength()) {
            violations.add(String.format("Password must be at least %d characters", policy.getMinLength()));
        }
        if (password.length() > policy.getMaxLength()) {
            violations.add(String.format("Password must not exceed %d characters", policy.getMaxLength()));
        }

        // Complexity validation
        if (policy.isRequireUppercase() && !UPPERCASE_PATTERN.matcher(password).find()) {
            violations.add("Password must contain at least one uppercase letter");
        }
        if (policy.isRequireLowercase() && !LOWERCASE_PATTERN.matcher(password).find()) {
            violations.add("Password must contain at least one lowercase letter");
        }
        if (policy.isRequireDigit() && !DIGIT_PATTERN.matcher(password).find()) {
            violations.add("Password must contain at least one digit");
        }
        if (policy.isRequireSpecialChar() && !SPECIAL_CHAR_PATTERN.matcher(password).find()) {
            violations.add("Password must contain at least one special character");
        }

        // Context validation
        if (policy.isPreventContainsUsername() && username != null && !username.isEmpty()) {
            if (password.toLowerCase().contains(username.toLowerCase())) {
                violations.add("Password must not contain your username");
            }
        }
        if (policy.isPreventContainsEmail() && email != null && !email.isEmpty()) {
            String emailPrefix = email.split("@")[0].toLowerCase();
            if (emailPrefix.length() >= 3 && password.toLowerCase().contains(emailPrefix)) {
                violations.add("Password must not contain your email");
            }
        }

        // Breached password check
        if (policy.isPreventBreached()) {
            try {
                if (isPasswordBreached(password)) {
                    violations.add("This password has been exposed in a data breach and cannot be used");
                }
            } catch (Exception e) {
                log.warn("Failed to check password against breach database: {}", e.getMessage());
                // Don't fail validation if HIBP is unavailable
            }
        }

        // Calculate strength
        int strengthScore = calculateStrengthScore(password);
        String strengthLabel = getStrengthLabel(strengthScore);

        // Minimum strength check
        if (strengthScore < policy.getMinStrengthScore()) {
            violations.add(String.format("Password is too weak (minimum strength: %s)", getStrengthLabel(policy.getMinStrengthScore())));
        }

        if (violations.isEmpty()) {
            return ValidationResult.success(strengthScore, strengthLabel);
        }
        return ValidationResult.failure(violations, strengthScore, strengthLabel);
    }

    /**
     * Check if password has been exposed in data breaches using Have I Been Pwned API.
     * Uses k-Anonymity model for privacy protection.
     *
     * @param password The plaintext password
     * @return true if password is found in breach database
     */
    public boolean isPasswordBreached(String password) {
        try {
            // Calculate SHA-1 hash
            String sha1Hash = sha1(password).toUpperCase();
            String prefix = sha1Hash.substring(0, 5);
            String suffix = sha1Hash.substring(5);

            // Query HIBP API with hash prefix
            String response = restClient.get()
                .uri(HIBP_API_URL + prefix)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (req, res) -> {
                    log.warn("HIBP API error: {}", res.getStatusCode());
                })
                .body(String.class);

            if (response == null || response.isEmpty()) {
                return false;
            }

            // Search for our hash suffix in the response
            for (String line : response.split("\r?\n")) {
                String[] parts = line.split(":");
                if (parts.length >= 2) {
                    String hashSuffix = parts[0].trim();
                    int count = Integer.parseInt(parts[1].trim());

                    if (hashSuffix.equalsIgnoreCase(suffix) && count > HIBP_BREACH_THRESHOLD) {
                        log.debug("Password found in breach database with {} occurrences", count);
                        return true;
                    }
                }
            }

            return false;
        } catch (Exception e) {
            log.error("Failed to check password against HIBP: {}", e.getMessage());
            throw new RuntimeException("Failed to validate password against breach database", e);
        }
    }

    /**
     * Calculate password strength score (0-4).
     * Based on length, character variety, and patterns.
     */
    public int calculateStrengthScore(String password) {
        if (password == null || password.isEmpty()) {
            return 0;
        }

        int score = 0;

        // Length contribution
        if (password.length() >= 8) score++;
        if (password.length() >= 12) score++;
        if (password.length() >= 16) score++;

        // Character variety contribution
        int charTypes = 0;
        if (UPPERCASE_PATTERN.matcher(password).find()) charTypes++;
        if (LOWERCASE_PATTERN.matcher(password).find()) charTypes++;
        if (DIGIT_PATTERN.matcher(password).find()) charTypes++;
        if (SPECIAL_CHAR_PATTERN.matcher(password).find()) charTypes++;

        if (charTypes >= 3) score++;
        if (charTypes >= 4) score++;

        // Penalize common patterns
        if (hasCommonPatterns(password)) {
            score = Math.max(0, score - 1);
        }

        // Cap at 4
        return Math.min(4, score);
    }

    /**
     * Get human-readable strength label.
     */
    public String getStrengthLabel(int score) {
        return switch (score) {
            case 0 -> "Very Weak";
            case 1 -> "Weak";
            case 2 -> "Fair";
            case 3 -> "Good";
            case 4 -> "Strong";
            default -> "Unknown";
        };
    }

    /**
     * Check for common weak patterns.
     */
    private boolean hasCommonPatterns(String password) {
        String lower = password.toLowerCase();

        // Sequential characters
        if (lower.contains("123") || lower.contains("abc") || lower.contains("qwerty")) {
            return true;
        }

        // Repeated characters
        if (Pattern.compile("(.)\\1{2,}").matcher(lower).find()) {
            return true;
        }

        // Common weak passwords patterns
        String[] weakPatterns = {"password", "letmein", "welcome", "admin", "login"};
        for (String pattern : weakPatterns) {
            if (lower.contains(pattern)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Calculate SHA-1 hash of a string.
     */
    private String sha1(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-1 algorithm not available", e);
        }
    }

    /**
     * Get password policy for frontend display.
     */
    public PasswordPolicyDto getPasswordPolicy() {
        return new PasswordPolicyDto(
            policy.getMinLength(),
            policy.getMaxLength(),
            policy.isRequireUppercase(),
            policy.isRequireLowercase(),
            policy.isRequireDigit(),
            policy.isRequireSpecialChar(),
            policy.getMinStrengthScore(),
            policy.isShowStrengthFeedback()
        );
    }

    /**
     * DTO for password policy (frontend consumption).
     */
    public record PasswordPolicyDto(
        int minLength,
        int maxLength,
        boolean requireUppercase,
        boolean requireLowercase,
        boolean requireDigit,
        boolean requireSpecialChar,
        int minStrengthScore,
        boolean showStrengthFeedback
    ) {}
}
