package com.ecommerce.product.repository;

import com.ecommerce.product.model.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ProductRepository extends JpaRepository<Product, UUID>, JpaSpecificationExecutor<Product> {

    Optional<Product> findBySlug(String slug);

    @Query("SELECT p FROM Product p WHERE p.id = :id")
    Optional<Product> findByIdWithVariants(@Param("id") UUID id);

    Optional<Product> findBySku(String sku);

    boolean existsBySlug(String slug);

    boolean existsBySku(String sku);

    Page<Product> findByStatus(Product.ProductStatus status, Pageable pageable);

    Page<Product> findByFeaturedTrue(Pageable pageable);

    @Query("SELECT p FROM Product p JOIN p.categories c WHERE c.id = :categoryId AND p.status = :status")
    Page<Product> findByCategoryIdAndStatus(
            @Param("categoryId") UUID categoryId,
            @Param("status") Product.ProductStatus status,
            Pageable pageable
    );

    @Query("SELECT p FROM Product p WHERE p.price BETWEEN :minPrice AND :maxPrice AND p.status = :status")
    Page<Product> findByPriceRangeAndStatus(
            @Param("minPrice") BigDecimal minPrice,
            @Param("maxPrice") BigDecimal maxPrice,
            @Param("status") Product.ProductStatus status,
            Pageable pageable
    );

    @Query("SELECT p FROM Product p WHERE LOWER(p.name) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
            "OR LOWER(p.description) LIKE LOWER(CONCAT('%', :keyword, '%'))")
    Page<Product> searchByKeyword(@Param("keyword") String keyword, Pageable pageable);

    @Query("SELECT p FROM Product p WHERE p.id IN :ids")
    List<Product> findByIds(@Param("ids") List<UUID> ids);

    @Query("SELECT COUNT(p) FROM Product p WHERE p.status = :status")
    long countByStatus(@Param("status") Product.ProductStatus status);

    @Query("SELECT COUNT(p) > 0 FROM Product p JOIN p.categories c WHERE c.id = :categoryId")
    boolean existsByCategoryId(@Param("categoryId") UUID categoryId);

    // ==================== Admin Stats Queries ====================

    /**
     * Count total products.
     */
    @Query("SELECT COUNT(p) FROM Product p")
    long countTotalProducts();

    /**
     * Count featured products.
     */
    @Query("SELECT COUNT(p) FROM Product p WHERE p.featured = true")
    long countFeaturedProducts();

    /**
     * Count products created since a specific time.
     */
    @Query("SELECT COUNT(p) FROM Product p WHERE p.createdAt >= :since")
    long countProductsSince(@Param("since") Instant since);

    /**
     * Get products by status breakdown.
     */
    @Query("SELECT p.status, COUNT(p) FROM Product p GROUP BY p.status")
    List<Object[]> getProductCountByStatus();

}
