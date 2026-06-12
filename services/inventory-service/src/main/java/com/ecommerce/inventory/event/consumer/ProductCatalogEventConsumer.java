package com.ecommerce.inventory.event.consumer;

import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.dto.ProductCreatedEvent;
import com.ecommerce.event.dto.ProductUpdatedEvent;
import com.ecommerce.inventory.model.entity.InventoryItem;
import com.ecommerce.inventory.repository.InventoryItemRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * CQRS read-model consumer: keeps denormalized product catalog fields on
 * {@link InventoryItem} (productName, categoryName) in sync with the
 * authoritative product-service via Kafka event replication.
 *
 * <p>Without this consumer, admin inventory search can only match by SKU
 * or product UUID — not product name — because inventory-service owns a
 * separate database from product-service (database-per-service pattern).
 *
 * <p>Consistency model: <b>eventual</b>. Consumers receive events within
 * Kafka's end-to-end latency (typically &lt; 1s under normal load). If the
 * consumer is down, events accumulate in the partition; on restart it
 * replays from the last committed offset — no data loss.
 *
 * <p>References:
 * <ul>
 *   <li>Magento MSI {@code InventoryIndexer} — same pattern, materializes
 *       product-related fields into inventory read tables.</li>
 *   <li>Chris Richardson, <i>Microservices Patterns</i> Ch.7 (CQRS)</li>
 *   <li>Alibaba DDD 数据冗余 / 宽表 (wide-table denormalization)</li>
 *   <li>Medusa v2 {@code @medusajs/index} module</li>
 * </ul>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ProductCatalogEventConsumer {

    private final InventoryItemRepository inventoryItemRepository;

    @KafkaListener(topics = EventTopics.PRODUCT_CREATED, groupId = "inventory-service-catalog")
    @Transactional
    public void onProductCreated(ProductCreatedEvent event) {
        if (event == null || event.getProductId() == null) {
            log.warn("Ignoring ProductCreatedEvent with null productId");
            return;
        }
        updateCachedFields(event.getProductId(), event.getName(), event.getCategoryName(), "created");
    }

    @KafkaListener(topics = EventTopics.PRODUCT_UPDATED, groupId = "inventory-service-catalog")
    @Transactional
    public void onProductUpdated(ProductUpdatedEvent event) {
        if (event == null || event.getProductId() == null) {
            log.warn("Ignoring ProductUpdatedEvent with null productId");
            return;
        }
        updateCachedFields(event.getProductId(), event.getName(), event.getCategoryName(), "updated");
    }

    /**
     * Sync cached fields for every inventory row belonging to this product.
     * A single product can have multiple inventory rows (one per warehouse) —
     * all of them carry the same productName/categoryName, so we update in bulk.
     */
    private void updateCachedFields(String productIdStr, String name, String categoryName, String reason) {
        UUID productId;
        try {
            productId = UUID.fromString(productIdStr);
        } catch (IllegalArgumentException e) {
            log.warn("Ignoring product event with malformed productId: {}", productIdStr);
            return;
        }

        List<InventoryItem> items = inventoryItemRepository.findByProductId(productId);
        if (items.isEmpty()) {
            // No inventory row yet — the catalog event arrived before any stock
            // was provisioned for this product. This is expected and harmless:
            // when inventory IS later created, it either takes the name from
            // the creator or from the next product.updated event.
            log.debug("No inventory rows for product {} — skipping {} cache sync", productId, reason);
            return;
        }

        int changed = 0;
        for (InventoryItem item : items) {
            boolean nameChanged = name != null && !name.equals(item.getProductName());
            boolean catChanged = categoryName != null && !categoryName.equals(item.getCategoryName());
            if (nameChanged) item.setProductName(name);
            if (catChanged) item.setCategoryName(categoryName);
            if (nameChanged || catChanged) changed++;
        }

        if (changed > 0) {
            inventoryItemRepository.saveAll(items);
            log.info("Synced product {} cache from {} event — {} inventory row(s) updated",
                    productId, reason, changed);
        }
    }
}
