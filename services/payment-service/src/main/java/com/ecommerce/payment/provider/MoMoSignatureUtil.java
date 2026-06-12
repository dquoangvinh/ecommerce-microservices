package com.ecommerce.payment.provider;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

/**
 * MoMo HMAC_SHA256 signature utility.
 * MoMo requires fields to be concatenated in alphabetical order separated by '&amp;'.
 */
public final class MoMoSignatureUtil {

    private MoMoSignatureUtil() {}

    /**
     * Compute HMAC_SHA256 signature from raw data string.
     *
     * @param secretKey the MoMo secret key
     * @param rawData   the concatenated data string (key=value&amp;key=value...)
     * @return hex-encoded HMAC_SHA256 signature
     */
    public static String sign(String secretKey, String rawData) {
        try {
            Mac hmac = Mac.getInstance("HmacSHA256");
            SecretKeySpec keySpec = new SecretKeySpec(secretKey.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            hmac.init(keySpec);
            byte[] hash = hmac.doFinal(rawData.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (Exception e) {
            throw new RuntimeException("Failed to calculate HMAC SHA256", e);
        }
    }
}
