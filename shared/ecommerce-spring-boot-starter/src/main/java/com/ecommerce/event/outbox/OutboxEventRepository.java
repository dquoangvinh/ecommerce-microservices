package com.ecommerce.event.outbox;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {

    @Query(value = """
            SELECT * FROM outbox_events
            WHERE status = 'PENDING'
            ORDER BY created_at ASC
            LIMIT :batchSize
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<OutboxEvent> findPendingEventsForUpdate(@Param("batchSize") int batchSize);

    @Modifying
    @Query(value = "UPDATE outbox_events SET status = 'PROCESSED', processed_at = :now WHERE id = :id",
            nativeQuery = true)
    void markAsProcessed(@Param("id") UUID id, @Param("now") Instant now);

    @Modifying
    @Query(value = """
            UPDATE outbox_events SET retry_count = retry_count + 1,
            status = CASE WHEN retry_count + 1 >= :maxRetries THEN 'FAILED' ELSE 'PENDING' END,
            failure_reason = :failureReason
            WHERE id = :id
            """, nativeQuery = true)
    void markAsRetry(@Param("id") UUID id, @Param("maxRetries") int maxRetries,
                     @Param("failureReason") String failureReason);

    @Modifying
    @Query(value = "UPDATE outbox_events SET status = 'PENDING' WHERE status = 'SENDING' AND created_at < :stuckBefore",
            nativeQuery = true)
    int resetStuckSendingEvents(@Param("stuckBefore") Instant stuckBefore);

    @Modifying
    @Query("DELETE FROM OutboxEvent e WHERE e.status = 'PROCESSED' AND e.processedAt < :before")
    int deleteProcessedBefore(@Param("before") Instant before);

    @Modifying
    @Query(value = "DELETE FROM outbox_events WHERE status = 'FAILED' AND created_at < :before",
            nativeQuery = true)
    int deleteFailedBefore(@Param("before") Instant before);
}
