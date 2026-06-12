package com.ecommerce.product.service;

import com.ecommerce.product.config.S3Properties;
import com.ecommerce.product.model.dto.PresignedUrlRequest;
import com.ecommerce.product.model.dto.PresignedUrlResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class FileUploadService {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/gif"
    );

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

    private final S3Presigner s3Presigner;
    private final S3Properties s3Properties;

    public PresignedUrlResponse generatePresignedUrl(PresignedUrlRequest request) {
        validateRequest(request);

        String key = generateKey(request.getFileName());

        // Note: Do NOT set contentLength here — it becomes a signed header,
        // and browsers treat Content-Length as a forbidden header (auto-set).
        // Signing it causes signature mismatch on browser PUT uploads.
        // File size is validated server-side before presigning.
        PutObjectRequest putObjectRequest = PutObjectRequest.builder()
                .bucket(s3Properties.bucket())
                .key(key)
                .contentType(request.getContentType())
                .build();

        PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(s3Properties.presignTtlMinutes()))
                .putObjectRequest(putObjectRequest)
                .build();

        var presignedUrl = s3Presigner.presignPutObject(presignRequest);

        String publicUrl = buildPublicUrl(key);

        log.info("Generated presigned URL for key={}, contentType={}, size={}",
                key, request.getContentType(), request.getFileSize());

        return PresignedUrlResponse.builder()
                .uploadUrl(presignedUrl.url().toString())
                .publicUrl(publicUrl)
                .key(key)
                .build();
    }

    private void validateRequest(PresignedUrlRequest request) {
        if (!ALLOWED_CONTENT_TYPES.contains(request.getContentType())) {
            throw new IllegalArgumentException(
                    "Invalid content type: " + request.getContentType()
                            + ". Allowed: " + ALLOWED_CONTENT_TYPES);
        }
        if (request.getFileSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "File size exceeds maximum of " + (MAX_FILE_SIZE / 1024 / 1024) + "MB");
        }
    }

    private String generateKey(String fileName) {
        String sanitized = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        return "products/" + UUID.randomUUID() + "/" + sanitized;
    }

    private String buildPublicUrl(String key) {
        String endpoint = s3Properties.endpoint();
        String bucket = s3Properties.bucket();

        if (endpoint != null && !endpoint.isBlank()) {
            // LocalStack / MinIO: path-style URL
            return endpoint + "/" + bucket + "/" + key;
        }
        // AWS S3: virtual-hosted-style URL
        return "https://" + bucket + ".s3." + s3Properties.region() + ".amazonaws.com/" + key;
    }
}
