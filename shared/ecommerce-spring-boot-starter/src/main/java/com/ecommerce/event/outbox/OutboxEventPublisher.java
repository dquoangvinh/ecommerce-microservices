package com.ecommerce.event.outbox;

import com.ecommerce.common.util.JsonUtils;
import io.opentelemetry.api.trace.Span;
import io.opentelemetry.api.trace.SpanContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional Outbox publisher — writes events to the outbox table
 * within the caller's existing transaction, guaranteeing atomicity
 * between business data and the event record.
 *
 * <p>Captures the current W3C traceparent so the {@link OutboxPoller} can restore
 * trace context when publishing to Kafka, maintaining distributed tracing continuity.</p>
 */
@Slf4j
@RequiredArgsConstructor
public class OutboxEventPublisher {

    private final OutboxEventRepository outboxEventRepository;

    /**
     * Save an event to the outbox table. Must be called within an existing @Transactional context.
     * Uses MANDATORY propagation to enforce this — will throw if no transaction is active.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void publish(String topic, String key, Object event) {
        String payload = JsonUtils.toJson(event);
        String eventType = event.getClass().getSimpleName();

        OutboxEvent outboxEvent = OutboxEvent.builder()
                .topic(topic)
                .eventKey(key)
                .payload(payload)
                .eventType(eventType)
                .traceParent(captureTraceParent())
                .build();

        outboxEventRepository.save(outboxEvent);
        log.debug("Outbox event saved: topic={}, key={}, type={}", topic, key, eventType);
    }

    /**
     * Capture current W3C traceparent header from active span.
     * Format: 00-{traceId}-{spanId}-{traceFlags}
     */
    private String captureTraceParent() {
        SpanContext ctx = Span.current().getSpanContext();
        if (!ctx.isValid()) return null;
        return String.format("00-%s-%s-%s",
                ctx.getTraceId(), ctx.getSpanId(), ctx.getTraceFlags().asHex());
    }
}
