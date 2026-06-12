package com.ecommerce.event.config;

import com.ecommerce.event.dto.EventMetadata;

import java.time.Instant;
import java.util.UUID;

/**
 * Utility for building {@link EventMetadata} with standard fields.
 *
 * <p>Eliminates duplicate {@code buildMetadata()} private methods across services.
 * Each service passes its own {@code source} identifier (e.g., "order-service").</p>
 *
 * <p>Usage:
 * <pre>{@code
 * EventMetadata metadata = EventMetadataBuilder.build("OrderCreatedEvent", "order-service");
 * }</pre>
 */
public final class EventMetadataBuilder {

    private EventMetadataBuilder() {
        // Utility class
    }

    /**
     * Build EventMetadata with auto-generated eventId, correlationId, and current timestamp.
     *
     * @param eventType the event type name (e.g., "OrderCreatedEvent")
     * @param source    the source service name (e.g., "order-service")
     * @return populated EventMetadata
     */
    public static EventMetadata build(String eventType, String source) {
        return EventMetadata.builder()
                .eventId(UUID.randomUUID().toString())
                .eventType(eventType)
                .timestamp(Instant.now())
                .source(source)
                .correlationId(UUID.randomUUID().toString())
                .version(1)
                .build();
    }

    /**
     * Build EventMetadata with a specific correlationId (for saga tracing).
     *
     * @param eventType     the event type name
     * @param source        the source service name
     * @param correlationId explicit correlation ID to propagate across saga steps
     * @return populated EventMetadata
     */
    public static EventMetadata build(String eventType, String source, String correlationId) {
        return EventMetadata.builder()
                .eventId(UUID.randomUUID().toString())
                .eventType(eventType)
                .timestamp(Instant.now())
                .source(source)
                .correlationId(correlationId)
                .version(1)
                .build();
    }

}
