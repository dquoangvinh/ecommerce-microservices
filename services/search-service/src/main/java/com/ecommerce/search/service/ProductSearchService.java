package com.ecommerce.search.service;

import com.ecommerce.search.model.ProductDocument;
import com.ecommerce.search.repository.ProductSearchRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.List;

/**
 * Service for product search operations.
 *
 * Provides full-text search, filtering, and autocomplete functionality
 * using Elasticsearch as the search engine.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProductSearchService {
    private final ProductSearchRepository searchRepository;

    /**
     * Full-text search across product name and description.
     *
     * @param keyword search query
     * @param pageable pagination parameters
     * @return page of matching products
     */
    public Page<ProductDocument> search(String keyword, Pageable pageable) {
        log.info("Searching products with keyword: {}", keyword);
        return searchRepository.searchByKeyword(keyword, pageable);
    }

    /**
     * Search-as-you-type autocomplete suggestions.
     *
     * @param prefix search prefix (minimum 2 characters)
     * @return list of matching product suggestions (max 10)
     */
    public List<ProductDocument> autocomplete(String prefix) {
        if (prefix == null || prefix.length() < 2) {
            return List.of();
        }
        log.debug("Autocomplete for prefix: {}", prefix);
        List<ProductDocument> results = searchRepository.autocomplete(prefix);
        // Limit to 10 suggestions
        return results.size() > 10 ? results.subList(0, 10) : results;
    }

    /**
     * Advanced search with filters.
     */
    public Page<ProductDocument> searchWithFilters(String keyword, String category,
            BigDecimal minPrice, BigDecimal maxPrice, Pageable pageable) {
        log.info("Searching with filters - keyword: {}, category: {}, price: {}-{}",
                keyword, category, minPrice, maxPrice);
        return searchRepository.searchWithFilters(keyword, category, minPrice, maxPrice, pageable);
    }

    public Page<ProductDocument> searchByCategory(String category, Pageable pageable) {
        return searchRepository.findByCategoriesAndStatus(category, "ACTIVE", pageable);
    }

    public Page<ProductDocument> searchByBrand(String brand, Pageable pageable) {
        return searchRepository.findByBrand(brand, pageable);
    }

    public Page<ProductDocument> searchByPriceRange(BigDecimal minPrice, BigDecimal maxPrice, Pageable pageable) {
        return searchRepository.findByPriceBetween(minPrice, maxPrice, pageable);
    }

    public Page<ProductDocument> getFeaturedProducts(Pageable pageable) {
        return searchRepository.findByFeaturedTrueAndStatus("ACTIVE", pageable);
    }

    public Page<ProductDocument> getTopRatedProducts(Double minRating, Pageable pageable) {
        return searchRepository.findByAverageRatingGreaterThanEqual(minRating, pageable);
    }

    public void indexProduct(ProductDocument product) {
        log.info("Indexing product: {}", product.getProductId());
        searchRepository.save(product);
    }

    public void deleteProduct(String productId) {
        log.info("Deleting product from index: {}", productId);
        searchRepository.deleteById(productId);
    }

    public long countAll() {
        return searchRepository.count();
    }
}
