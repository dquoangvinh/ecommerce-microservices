package com.ecommerce.notification.config;

import org.bson.UuidRepresentation;
import org.springframework.boot.mongodb.autoconfigure.MongoClientSettingsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * MongoDB client-level configuration.
 *
 * Separated from MongoConfig (which injects MongoTemplate) to avoid
 * circular dependency: MongoClient → MongoTemplate → MongoConfig → MongoClient.
 */
@Configuration
public class MongoClientConfig {

    /**
     * Configure UUID representation for MongoDB Java Driver 5.x.
     * Driver 5.x defaults to UNSPECIFIED — must explicitly set STANDARD
     * to encode java.util.UUID fields.
     */
    @Bean
    public MongoClientSettingsBuilderCustomizer uuidRepresentationCustomizer() {
        return settings -> settings.uuidRepresentation(UuidRepresentation.STANDARD);
    }
}
