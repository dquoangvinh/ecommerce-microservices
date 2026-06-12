package com.ecommerce.event.outbox;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Polling Publisher — reads pending outbox events and sends them to Kafka.
 *
 * <p>Runs on a fixed delay (default 1 second). Uses a two-phase approach:</p>
 * <ol>
 *   <li><b>Claim</b>: short transaction to SELECT FOR UPDATE SKIP LOCKED + mark as SENDING
 *       via JPA dirty checking (releases row locks on commit).</li>
 *   <li><b>Send</b>: Kafka publish outside any transaction — no DB locks held during
 *       network I/O.</li>
 *   <li><b>Acknowledge</b>: short transaction per event to mark PROCESSED or retry.</li>
 * </ol>
 *
 * <p>Uses {@link TransactionTemplate} (programmatic) instead of {@code @Transactional}
 * on helper methods to avoid the Spring AOP self-invocation problem.</p>
 *
 * <p>Failed events are retried up to 5 times before being marked FAILED.
 * Processed events older than 24 hours are cleaned up automatically.
 * Events stuck in SENDING for more than 5 minutes (e.g. poller crash) are
 * reset to PENDING.</p>
 */
@Slf4j
@RequiredArgsConstructor
public class OutboxPoller {

    private static final int BATCH_SIZE = 100;
    private static final int MAX_RETRIES = 5;
    private static final int KAFKA_SEND_TIMEOUT_SECONDS = 10;

    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> outboxKafkaTemplate;
    private final TransactionTemplate transactionTemplate;

    @Scheduled(fixedDelayString = "${app.outbox.poll-interval-ms:500}")
    public void pollAndPublish() {
        // Phase 1: Claim — short transaction via TransactionTemplate
        // SELECT FOR UPDATE SKIP LOCKED + dirty checking sets status → SENDING
        // Locks released on commit
        List<OutboxEvent> claimed = transactionTemplate.execute(_ -> {
            List<OutboxEvent> events = outboxEventRepository.findPendingEventsForUpdate(BATCH_SIZE);
            for (OutboxEvent event : events) {
                event.setStatus(OutboxEvent.OutboxStatus.SENDING);
            }
            return events;
        });

        if (claimed == null || claimed.isEmpty()) {
            return;
        }

        log.debug("Outbox poller: claimed {} events", claimed.size());

        // Phase 2: Send to Kafka — NO transaction, no DB locks held
        for (OutboxEvent event : claimed) {
            try {
                ProducerRecord<String, String> record = new ProducerRecord<>(
                        event.getTopic(), null, event.getEventKey(), event.getPayload(),
                        buildHeaders(event.getTraceParent()));
                outboxKafkaTemplate.send(record)
                        .get(KAFKA_SEND_TIMEOUT_SECONDS, TimeUnit.SECONDS);

                // Phase 3: Mark processed — short transaction
                transactionTemplate.executeWithoutResult(_ ->
                        outboxEventRepository.markAsProcessed(event.getId(), Instant.now())
                );
                log.debug("Outbox event published: id={}, topic={}", event.getId(), event.getTopic());

            } catch (InterruptedException _) {
                Thread.currentThread().interrupt();
                transactionTemplate.executeWithoutResult(_ ->
                        outboxEventRepository.markAsRetry(event.getId(), MAX_RETRIES, "Interrupted")
                );
                log.warn("Outbox event send interrupted: id={}, topic={}", event.getId(), event.getTopic());
                break; // stop processing remaining events
            } catch (Exception ex) {
                // Mark for retry or permanent failure — short transaction
                String reason = ex.getMessage() != null
                        ? ex.getMessage().substring(0, Math.min(ex.getMessage().length(), 500))
                        : ex.getClass().getSimpleName();
                transactionTemplate.executeWithoutResult(_ ->
                        outboxEventRepository.markAsRetry(event.getId(), MAX_RETRIES, reason)
                );

                if (event.getRetryCount() + 1 >= MAX_RETRIES) {
                    log.error("Outbox event permanently failed after {} retries: id={}, topic={}",
                            MAX_RETRIES, event.getId(), event.getTopic(), ex);
                } else {
                    log.warn("Outbox event send failed (retry {}/{}): id={}, topic={}",
                            event.getRetryCount() + 1, MAX_RETRIES, event.getId(), event.getTopic(), ex);
                }
            }
        }
    }

    @Scheduled(fixedDelayString = "${app.outbox.cleanup-interval-ms:3600000}")
    public void cleanupProcessedEvents() {
        transactionTemplate.executeWithoutResult(_ -> {
            // Reset events stuck in SENDING for > 5 minutes (poller crash recovery)
            Instant stuckBefore = Instant.now().minus(5, ChronoUnit.MINUTES);
            int reset = outboxEventRepository.resetStuckSendingEvents(stuckBefore);
            if (reset > 0) {
                log.warn("Outbox cleanup: reset {} stuck SENDING events back to PENDING", reset);
            }

            // Delete old processed events
            Instant processedCutoff = Instant.now().minus(24, ChronoUnit.HOURS);
            int deleted = outboxEventRepository.deleteProcessedBefore(processedCutoff);
            if (deleted > 0) {
                log.info("Outbox cleanup: deleted {} processed events older than 24h", deleted);
            }

            // Delete old failed events (kept 7 days for admin inspection)
            Instant failedCutoff = Instant.now().minus(7, ChronoUnit.DAYS);
            int failedDeleted = outboxEventRepository.deleteFailedBefore(failedCutoff);
            if (failedDeleted > 0) {
                log.warn("Outbox cleanup: deleted {} failed events older than 7 days", failedDeleted);
            }
        });
    }

    /**
     * Build Kafka headers with W3C traceparent for distributed tracing continuity.
     * Consumer's OTel instrumentation reads this header to continue the trace.
     */
    private RecordHeaders buildHeaders(String traceParent) {
        RecordHeaders headers = new RecordHeaders();
        if (traceParent != null && !traceParent.isBlank()) {
            headers.add("traceparent", traceParent.getBytes(StandardCharsets.UTF_8));
        }
        return headers;
    }
}
