package com.ecommerce.user.model.dto;

import com.ecommerce.user.model.entity.LoginAudit;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * DTO for user activity/audit events.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserActivityDto {

    private UUID id;
    private UUID userId;
    private String username;
    private String email;
    private LoginAudit.EventType eventType;
    private String ipAddress;
    private String userAgent;
    private String location;
    private boolean success;
    private String failureReason;
    private Map<String, Object> metadata;
    private Instant createdAt;

}
