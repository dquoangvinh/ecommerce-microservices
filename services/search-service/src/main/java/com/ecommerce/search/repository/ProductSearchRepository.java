package com.ecommerce.search.repository;

import com.ecommerce.search.model.ProductDocument;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.elasticsearch.annotations.Query;
import org.springframework.data.elasticsearch.repository.ElasticsearchRepository;
import org.springframework.stereotype.Repository;
import java.math.BigDecimal;
import java.util.List;

/**
 * Elasticsearch repository for product search operations.
 *
 * Provides:
 * - Full-text search with Vietnamese language support
 * - Autocomplete/search-as-you-type suggestions
 * - Filtering by category, price range, brand, status
 * - Sorting by relevance, price, rating
 */
@Repository
public interface ProductSearchRepository extends ElasticsearchRepository<ProductDocument, String> {

    Page<ProductDocument> findByNameContaining(String name, Pageable pageable);

    Page<ProductDocument> findByCategories(String category, Pageable pageable);

    Page<ProductDocument> findByCategoriesAndStatus(String category, String status, Pageable pageable);

    Page<ProductDocument> findByBrand(String brand, Pageable pageable);

    Page<ProductDocument> findByPriceBetween(BigDecimal minPrice, BigDecimal maxPrice, Pageable pageable);

    Page<ProductDocument> findByFeaturedTrue(Pageable pageable);

    Page<ProductDocument> findByFeaturedTrueAndStatus(String status, Pageable pageable);

    Page<ProductDocument> findByAverageRatingGreaterThanEqual(Double minRating, Pageable pageable);

    List<ProductDocument> findByStatus(String status);

    /**
     * Full-text search across name and description fields.
     * Uses multi_match with boosting: name^3 means name matches are 3x more relevant.
     * Fuzziness handles typos (e.g., "iphoen" matches "iphone").
     */
    @Query("""
        {
          "bool": {
            "must": [
              {
                "multi_match": {
                  "query": "?0",
                  "fields": ["name^3", "name.autocomplete^2", "description", "brand^2"],
                  "type": "best_fields",
                  "fuzziness": "AUTO",
                  "prefix_length": 1
                }
              }
            ],
            "filter": [
              { "term": { "status": "ACTIVE" } }
            ]
          }
        }
        """)
    Page<ProductDocument> searchByKeyword(String keyword, Pageable pageable);

    /**
     * Autocomplete/search-as-you-type for product name suggestions.
     * Uses the name.autocomplete field with edge n-grams.
     */
    @Query("""
        {
          "bool": {
            "must": [
              {
                "match": {
                  "name.autocomplete": {
                    "query": "?0",
                    "operator": "and"
                  }
                }
              }
            ],
            "filter": [
              { "term": { "status": "ACTIVE" } }
            ]
          }
        }
        """)
    List<ProductDocument> autocomplete(String prefix);

    /**
     * Advanced search with multiple filters.
     */
    @Query("""
        {
          "bool": {
            "must": [
              {
                "multi_match": {
                  "query": "?0",
                  "fields": ["name^3", "description"],
                  "fuzziness": "AUTO"
                }
              }
            ],
            "filter": [
              { "term": { "categories": "?1" } },
              { "range": { "price": { "gte": ?2, "lte": ?3 } } }
            ]
          }
        }
        """)
    Page<ProductDocument> searchWithFilters(String keyword, String category, BigDecimal minPrice, BigDecimal maxPrice, Pageable pageable);
}
