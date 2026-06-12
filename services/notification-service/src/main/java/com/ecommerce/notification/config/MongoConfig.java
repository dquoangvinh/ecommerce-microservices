package com.ecommerce.notification.config;

import com.ecommerce.notification.model.entity.Notification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.data.mongodb.core.index.IndexResolver;
import org.springframework.data.mongodb.core.index.MongoPersistentEntityIndexResolver;
import org.springframework.data.mongodb.core.mapping.MongoMappingContext;

/**
 * MongoDB configuration for notification-service.
 *
 * This configuration ensures that all indexes defined on entities
 * are created when the application starts. This approach works
 * in both development and production environments.
 *
 * For production with large datasets, consider:
 * 1. Creating indexes during off-peak hours
 * 2. Using background index creation (default in MongoDB 4.2+)
 * 3. Monitoring index creation progress
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
public class MongoConfig {

    private final MongoTemplate mongoTemplate;
    private final MongoMappingContext mongoMappingContext;

    /**
     * Ensures indexes are created after application startup.
     * This is called after Spring context is fully initialized.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void initIndexes() {
        log.info("Initializing MongoDB indexes for notification-service...");

        try {
            ensureIndexes(Notification.class);
            log.info("MongoDB indexes initialized successfully");
        } catch (Exception e) {
            log.error("Failed to create MongoDB indexes: {}", e.getMessage(), e);
            // Don't fail startup - indexes can be created manually if needed
        }
    }

    /**
     * Creates indexes for a given entity class based on @Indexed and @CompoundIndex annotations.
     *
     * @param entityClass the entity class to create indexes for
     */
    private void ensureIndexes(Class<?> entityClass) {
        IndexOperations indexOps = mongoTemplate.indexOps(entityClass);

        // Resolve indexes from annotations
        IndexResolver resolver = new MongoPersistentEntityIndexResolver(mongoMappingContext);
        resolver.resolveIndexFor(entityClass).forEach(indexDefinition -> {
            log.debug("Ensuring index: {}", indexDefinition);
            indexOps.ensureIndex(indexDefinition);
        });

        // Log existing indexes
        indexOps.getIndexInfo().forEach(indexInfo ->
            log.info("Index on {}: {} (keys: {})",
                entityClass.getSimpleName(),
                indexInfo.getName(),
                indexInfo.getIndexFields())
        );
    }
}
