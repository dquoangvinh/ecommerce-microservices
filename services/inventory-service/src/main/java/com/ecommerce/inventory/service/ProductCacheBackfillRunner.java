package com.ecommerce.inventory.service;

import com.ecommerce.inventory.client.ProductCatalogClient;
import com.ecommerce.inventory.model.entity.InventoryItem;
import com.ecommerce.inventory.repository.InventoryItemRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * CQRS backfill + Reconciliation (dual duty):
 *
 * <p><b>Backfill</b>: populates the denormalized {@code product_name} and
 * {@code category_name} columns on inventory rows created before the
 * denormalization feature landed. Once every row has cached fields, the
 * scheduled pass becomes a cheap no-op.
 *
 * <p><b>Reconciliation Pattern</b> (Richardson 2024, Alibaba 兜底任务,
 * Coupang WMS): when product-service returns 404 for a cached productId,
 * soft-delete the inventory row. Guarantees eventual convergence even if a
 * {@code product.deleted} event is lost — defense-in-depth against Kafka
 * outage, consumer bug, or missed event. Transient failures (circuit-breaker
 * open, 5xx) leave rows unchanged for retry on the next scheduled pass.
 *
 * <p>Runs asynchronously on application start (doesn't block startup), then
 * reruns every 10 minutes. Steady-state cache maintenance is handled by
 * {@code ProductCatalogEventConsumer} reacting to Kafka product events —
 * this class is the safety net.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ProductCacheBackfillRunner implements ApplicationRunner {

    private static final int BATCH_SIZE = 100;

    private final InventoryItemRepository inventoryItemRepository;
    private final ProductCatalogClient productClient;

    @Override
    @Async
    public void run(ApplicationArguments args) {
        backfillMissing();
    }

    /**
     * Retry incomplete rows every 10 minutes. No-op once cache is warm.
     * Uses {@code fixedDelay} so a slow backfill pass doesn't overlap itself.
     */
    @Scheduled(fixedDelay = 10 * 60 * 1000, initialDelay = 10 * 60 * 1000)
    public void scheduledBackfill() {
        backfillMissing();
    }

    public void backfillMissing() {
        int totalUpdated = 0;
        int totalSoftDeleted = 0;
        int totalTransient = 0;
        int batchCount = 0;

        // Process in batches of BATCH_SIZE until no more rows are null. Looping
        // (instead of single-shot) ensures a full sync on startup regardless of
        // scale — with 10k rows, this runs 100 batches in a few seconds, then
        // converges to zero pending. Each batch is its own transaction so a
        // transient product-service failure doesn't roll back earlier progress.
        while (true) {
            BatchResult result = processBatch();
            if (result.fetched == 0) break;

            totalUpdated += result.updated;
            totalSoftDeleted += result.softDeleted;
            totalTransient += result.transient_;
            batchCount++;

            // Forward progress if we either filled a cache entry or removed a
            // dangling row. If all rows were transient failures, the same rows
            // return next query → would spin forever. Break and let the next
            // scheduled pass retry them after product-service recovers.
            if (result.updated == 0 && result.softDeleted == 0) {
                log.warn("Inventory reconciliation: batch of {} row(s) all transient-failed — " +
                        "product-service unreachable. Will retry next scheduled run.",
                        result.fetched);
                break;
            }

            // Safety cap — prevents any degenerate case from looping forever.
            if (batchCount >= 100) {
                log.warn("Inventory reconciliation: hit batch cap (100) — will resume on next scheduled run");
                break;
            }
        }

        if (totalUpdated > 0 || totalSoftDeleted > 0 || totalTransient > 0) {
            log.info("Inventory reconciliation complete: {} cache-updated, {} soft-deleted (product missing), " +
                            "{} transient-skipped across {} batch(es)",
                    totalUpdated, totalSoftDeleted, totalTransient, batchCount);
        } else {
            log.debug("Inventory reconciliation: no rows need update");
        }
    }

    @Transactional
    public BatchResult processBatch() {
        List<InventoryItem> pending = inventoryItemRepository.findTop100ByProductNameIsNull();
        if (pending.isEmpty()) {
            return new BatchResult(0, 0, 0, 0);
        }

        int updated = 0;
        int softDeleted = 0;
        int transient_ = 0;
        for (InventoryItem item : pending) {
            ProductCatalogClient.FetchResult result = productClient.fetch(item.getProductId());
            switch (result) {
                case ProductCatalogClient.FetchResult.Found(var product) -> {
                    if (product.getName() != null) item.setProductName(product.getName());
                    if (product.getCategoryName() != null) item.setCategoryName(product.getCategoryName());
                    updated++;
                }
                case ProductCatalogClient.FetchResult.NotFound() -> {
                    // Reconciliation: product truly gone in product-service.
                    // Soft-delete converges this read-side replica.
                    item.setDeleted(true);
                    log.warn("Inventory reconciliation: soft-deleting orphan row id={} productId={} sku={}",
                            item.getId(), item.getProductId(), item.getSku());
                    softDeleted++;
                }
                case ProductCatalogClient.FetchResult.Unavailable() -> transient_++;
            }
        }

        if (updated > 0 || softDeleted > 0) {
            inventoryItemRepository.saveAll(pending);
        }
        return new BatchResult(pending.size(), updated, softDeleted, transient_);
    }

    private record BatchResult(int fetched, int updated, int softDeleted, int transient_) {}
}
