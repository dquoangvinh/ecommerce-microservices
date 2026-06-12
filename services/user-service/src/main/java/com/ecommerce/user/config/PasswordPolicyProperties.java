package com.ecommerce.user.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuration properties for password policy.
 * Controls password complexity, reuse prevention, and breach checking.
 */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "password.policy")
public class PasswordPolicyProperties {

    /**
     * Minimum password length.
     * Default: 8 (NIST SP 800-63B recommendation)
     */
    private int minLength = 8;

    /**
     * Maximum password length.
     * Default: 128 (to accommodate passphrases while preventing DoS via bcrypt)
     */
    private int maxLength = 128;

    /**
     * Require at least one uppercase letter.
     * Default: true
     */
    private boolean requireUppercase = true;

    /**
     * Require at least one lowercase letter.
     * Default: true
     */
    private boolean requireLowercase = true;

    /**
     * Require at least one digit.
     * Default: true
     */
    private boolean requireDigit = true;

    /**
     * Require at least one special character.
     * Special characters: !@#$%^&*()_+-=[]{}|;':\",./<>?
     * Default: true
     */
    private boolean requireSpecialChar = true;

    /**
     * Check password against known breach databases (Have I Been Pwned API).
     * Default: true
     */
    private boolean preventBreached = true;

    /**
     * Minimum password score (0-4) from zxcvbn strength estimator.
     * 0: Too weak
     * 1: Weak
     * 2: Fair
     * 3: Good
     * 4: Strong
     * Default: 2 (Fair)
     */
    private int minStrengthScore = 2;

    /**
     * Prevent password containing username.
     * Default: true
     */
    private boolean preventContainsUsername = true;

    /**
     * Prevent password containing email.
     * Default: true
     */
    private boolean preventContainsEmail = true;

    /**
     * Enable password strength estimation feedback.
     * Default: true
     */
    private boolean showStrengthFeedback = true;
}
