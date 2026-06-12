package com.ecommerce.search.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.search.model.ProductDocument;
import com.ecommerce.search.service.ProductSearchService;
import com.ecommerce.search.service.TrendingSearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/search")
@RequiredArgsConstructor
public class SearchController {
    private final ProductSearchService searchService;
    private final TrendingSearchService trendingService;

    @GetMapping("/products")
    public ResponseEntity<ApiResponse<Page<ProductDocument>>> searchProducts(
            @RequestParam String keyword,
            @PageableDefault(size = 20) Pageable pageable) {
        // Track query as trending (fire-and-forget, never breaks the request)
        trendingService.track(keyword);
        Page<ProductDocument> results = searchService.search(keyword, pageable);
        return ResponseEntity.ok(ApiResponse.success(results));
    }

    /**
     * Lightweight autocomplete endpoint for the search bar dropdown.
     * Uses the {@code name.autocomplete} edge n-gram field for fast prefix matching.
     */
    @GetMapping("/products/autocomplete")
    public ResponseEntity<ApiResponse<List<ProductDocument>>> autocomplete(
            @RequestParam("q") String query,
            @RequestParam(value = "size", defaultValue = "8") int size) {
        List<ProductDocument> results = searchService.autocomplete(query);
        if (results.size() > size) {
            results = results.subList(0, size);
        }
        return ResponseEntity.ok(ApiResponse.success(results));
    }

    /**
     * Top trending search queries (Redis sorted set).
     */
    @GetMapping("/trending")
    public ResponseEntity<ApiResponse<List<String>>> getTrendingQueries(
            @RequestParam(value = "limit", defaultValue = "5") int limit) {
        List<String> queries = trendingService.getTopTrending(Math.min(Math.max(limit, 1), 20));
        return ResponseEntity.ok(ApiResponse.success(queries));
    }

    /**
     * Explicitly track a search query as trending. Used by the frontend when the user
     * submits a search from the search bar (covers cases where the search results page
     * itself doesn't hit {@code /products}).
     */
    @PostMapping("/track")
    public ResponseEntity<ApiResponse<Void>> trackQuery(@RequestParam("q") String query) {
        trendingService.track(query);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/products/category/{category}")
    public ResponseEntity<ApiResponse<Page<ProductDocument>>> searchByCategory(
            @PathVariable String category,
            @PageableDefault(size = 20) Pageable pageable) {
        Page<ProductDocument> results = searchService.searchByCategory(category, pageable);
        return ResponseEntity.ok(ApiResponse.success(results));
    }

    @GetMapping("/products/price-range")
    public ResponseEntity<ApiResponse<Page<ProductDocument>>> searchByPriceRange(
            @RequestParam BigDecimal minPrice,
            @RequestParam BigDecimal maxPrice,
            @PageableDefault(size = 20) Pageable pageable) {
        Page<ProductDocument> results = searchService.searchByPriceRange(minPrice, maxPrice, pageable);
        return ResponseEntity.ok(ApiResponse.success(results));
    }

    @GetMapping("/products/featured")
    public ResponseEntity<ApiResponse<Page<ProductDocument>>> getFeaturedProducts(
            @PageableDefault(size = 10) Pageable pageable) {
        Page<ProductDocument> results = searchService.getFeaturedProducts(pageable);
        return ResponseEntity.ok(ApiResponse.success(results));
    }
}
