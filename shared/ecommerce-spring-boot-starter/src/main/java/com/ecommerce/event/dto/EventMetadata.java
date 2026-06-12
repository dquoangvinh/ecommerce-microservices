package com.ecommerce.event.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;

/**
 * Common metadata for all domain events.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EventMetadata implements Serializable {

    private String eventId;
    private String eventType;
    private Instant timestamp;
    private String source;
    private String correlationId;
    @Builder.Default
    private int version = 1;

}
