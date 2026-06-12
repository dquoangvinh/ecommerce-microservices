package com.ecommerce.search.config;

import com.ecommerce.search.model.ProductDocument;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.IndexOperations;

/**
 * Elasticsearch index initialization configuration.
 *
 * Ensures that the products index is created with the correct
 * mappings and settings defined in ProductDocument entity and
 * elasticsearch/product-settings.json file.
 *
 * For production environments:
 * - Consider creating indexes during deployment, not on startup
 * - Use index aliases for zero-downtime reindexing
 * - Monitor index creation in large-scale deployments
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
public class ElasticsearchIndexInitializer {

    private final ElasticsearchOperations elasticsearchOperations;

    /**
     * Initialize Elasticsearch indexes after application startup.
     * Creates index with proper mappings if it doesn't exist.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void initializeIndexes() {
        log.info("Initializing Elasticsearch indexes for search-service...");

        try {
            ensureIndex(ProductDocument.class);
            log.info("Elasticsearch indexes initialized successfully");
        } catch (Exception e) {
            log.error("Failed to initialize Elasticsearch indexes: {}", e.getMessage(), e);
            // Don't fail startup - Elasticsearch might be temporarily unavailable
        }
    }

    /**
     * Ensures that an index exists for the given document class.
     * Creates the index with mappings if it doesn't exist.
     *
     * @param documentClass the document class to create index for
     */
    private void ensureIndex(Class<?> documentClass) {
        IndexOperations indexOps = elasticsearchOperations.indexOps(documentClass);

        if (!indexOps.exists()) {
            log.info("Creating index for: {}", documentClass.getSimpleName());
            indexOps.create();
            indexOps.putMapping();
            log.info("Index created successfully for: {}", documentClass.getSimpleName());
        } else {
            log.info("Index already exists for: {}", documentClass.getSimpleName());
            // Optionally update mappings for new fields (non-breaking changes only)
            try {
                indexOps.putMapping();
                log.info("Mappings updated for: {}", documentClass.getSimpleName());
            } catch (Exception e) {
                log.warn("Could not update mappings (may require reindex): {}", e.getMessage());
            }
        }
    }
}
