package com.ecommerce.search.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.elasticsearch.annotations.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Elasticsearch document for product search.
 *
 * Index Settings: elasticsearch/product-settings.json
 *
 * Analyzers:
 * - vietnamese_analyzer: For indexing Vietnamese text with accent folding
 * - vietnamese_search_analyzer: For searching with synonym support
 * - autocomplete_analyzer: For search-as-you-type with edge n-grams
 *
 * Fields optimized for:
 * - Full-text search on name and description
 * - Filtering by category, status, price range
 * - Sorting by price, rating, created date
 * - Autocomplete/suggest on product name
 */
@Document(indexName = "products", createIndex = false)
@Setting(settingPath = "elasticsearch/product-settings.json")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductDocument {
    @Id
    private String id;

    @Field(type = FieldType.Keyword)
    private UUID productId;

    /**
     * Product name with multi-field mapping:
     * - name: Full-text search with Vietnamese analyzer
     * - name.keyword: Exact match, sorting, aggregations
     * - name.autocomplete: Search-as-you-type suggestions
     */
    @MultiField(
        mainField = @Field(type = FieldType.Text, analyzer = "vietnamese_analyzer", searchAnalyzer = "vietnamese_search_analyzer"),
        otherFields = {
            @InnerField(suffix = "keyword", type = FieldType.Keyword),
            @InnerField(suffix = "autocomplete", type = FieldType.Text, analyzer = "autocomplete_analyzer", searchAnalyzer = "autocomplete_search_analyzer")
        }
    )
    private String name;

    @Field(type = FieldType.Text, analyzer = "vietnamese_analyzer", searchAnalyzer = "vietnamese_search_analyzer")
    private String description;

    @Field(type = FieldType.Keyword)
    private String sku;

    @Field(type = FieldType.Double)
    private BigDecimal price;

    @Field(type = FieldType.Keyword)
    private List<String> categories;

    @Field(type = FieldType.Keyword)
    private String brand;

    @Field(type = FieldType.Keyword)
    private String status;

    @Field(type = FieldType.Boolean)
    private boolean featured;

    @Field(type = FieldType.Double)
    private Double averageRating;

    @Field(type = FieldType.Integer)
    private Integer reviewCount;

    @Field(type = FieldType.Integer)
    private Integer stockQuantity;

    @Field(type = FieldType.Keyword)
    private String imageUrl;

    @Field(type = FieldType.Date, format = DateFormat.date_time)
    private Instant createdAt;

    @Field(type = FieldType.Date, format = DateFormat.date_time)
    private Instant updatedAt;
}
