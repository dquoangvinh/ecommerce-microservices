package com.ecommerce.product.service;

import com.ecommerce.product.mapper.ProductMapper;
import com.ecommerce.product.model.dto.ProductDto;
import com.ecommerce.product.model.dto.ProductStatsDto;
import com.ecommerce.product.model.entity.Category;
import com.ecommerce.product.model.entity.Product;
import com.ecommerce.product.model.entity.Review;
import com.ecommerce.product.repository.CategoryRepository;
import com.ecommerce.product.repository.ProductRepository;
import com.ecommerce.product.repository.ReviewRepository;
import jakarta.persistence.criteria.Join;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Service for admin product operations and statistics.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ReviewRepository reviewRepository;
    private final ProductMapper productMapper;

    /**
     * Get product statistics for admin dashboard.
     */
    @Transactional(readOnly = true)
    public ProductStatsDto getProductStats() {
        log.debug("Fetching product statistics");

        Instant startOfToday = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant startOfWeek = LocalDate.now().minusDays(7).atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant startOfMonth = LocalDate.now().minusDays(30).atStartOfDay(ZoneId.systemDefault()).toInstant();

        // Product counts
        long totalProducts = productRepository.countTotalProducts();
        long activeProducts = productRepository.countByStatus(Product.ProductStatus.ACTIVE);
        long draftProducts = productRepository.countByStatus(Product.ProductStatus.DRAFT);
        long archivedProducts = productRepository.countByStatus(Product.ProductStatus.DISCONTINUED);
        long outOfStockProducts = productRepository.countByStatus(Product.ProductStatus.OUT_OF_STOCK);
        long featuredProducts = productRepository.countFeaturedProducts();

        // Category counts
        long totalCategories = categoryRepository.countTotalCategories();
        long activeCategories = categoryRepository.countActiveCategories();

        // Review counts
        long totalReviews = reviewRepository.countTotalReviews();
        long pendingReviews = reviewRepository.countByStatus(Review.ReviewStatus.PENDING);
        long approvedReviews = reviewRepository.countByStatus(Review.ReviewStatus.APPROVED);
        long rejectedReviews = reviewRepository.countByStatus(Review.ReviewStatus.REJECTED);

        // Products by status breakdown
        Map<String, Long> productsByStatus = new HashMap<>();
        List<Object[]> statusCounts = productRepository.getProductCountByStatus();
        for (Object[] row : statusCounts) {
            Product.ProductStatus status = (Product.ProductStatus) row[0];
            Long count = (Long) row[1];
            productsByStatus.put(status.name(), count);
        }

        // New products by time period
        long newProductsToday = productRepository.countProductsSince(startOfToday);
        long newProductsThisWeek = productRepository.countProductsSince(startOfWeek);
        long newProductsThisMonth = productRepository.countProductsSince(startOfMonth);

        return ProductStatsDto.builder()
                .totalProducts(totalProducts)
                .activeProducts(activeProducts)
                .draftProducts(draftProducts)
                .archivedProducts(archivedProducts)
                .outOfStockProducts(outOfStockProducts)
                .totalCategories(totalCategories)
                .activeCategories(activeCategories)
                .totalReviews(totalReviews)
                .pendingReviews(pendingReviews)
                .approvedReviews(approvedReviews)
                .rejectedReviews(rejectedReviews)
                .productsByStatus(productsByStatus)
                .newProductsToday(newProductsToday)
                .newProductsThisWeek(newProductsThisWeek)
                .newProductsThisMonth(newProductsThisMonth)
                .featuredProducts(featuredProducts)
                .build();
    }

    /**
     * Search products with optional filters for admin.
     * Unlike the public search, this does NOT default to ACTIVE status —
     * admin can see products in any status.
     */
    @Transactional(readOnly = true)
    public Page<ProductDto> searchWithFilters(String keyword, String status, UUID categoryId, Pageable pageable) {
        log.debug("Admin search: keyword={}, status={}, categoryId={}", keyword, status, categoryId);

        Specification<Product> spec = (root, query, cb) -> cb.conjunction();

        // Status filter (no default — admin sees all statuses)
        if (status != null && !status.isBlank()) {
            try {
                Product.ProductStatus productStatus = Product.ProductStatus.valueOf(status);
                spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), productStatus));
            } catch (IllegalArgumentException ignored) {
                // Invalid status value — skip filter
            }
        }

        // Keyword search (name, description, sku)
        if (keyword != null && !keyword.isBlank()) {
            String pattern = "%" + keyword.toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("name")), pattern),
                    cb.like(cb.lower(root.get("description")), pattern),
                    cb.like(cb.lower(root.get("sku")), pattern)
            ));
        }

        // Category filter
        if (categoryId != null) {
            spec = spec.and((root, query, cb) -> {
                Join<Product, Category> join = root.join("categories");
                return cb.equal(join.get("id"), categoryId);
            });
        }

        return productRepository.findAll(spec, pageable).map(productMapper::toDto);
    }
}
