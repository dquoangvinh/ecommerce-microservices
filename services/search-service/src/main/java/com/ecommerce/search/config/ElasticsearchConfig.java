package com.ecommerce.search.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.elasticsearch.repository.config.EnableElasticsearchRepositories;

/**
 * Elasticsearch configuration.
 *
 * Client connection is auto-configured by Spring Boot from
 * spring.elasticsearch.uris property. This class only enables
 * repository scanning for the search package.
 */
@Configuration
@EnableElasticsearchRepositories(basePackages = "com.ecommerce.search.repository")
public class ElasticsearchConfig {
}
