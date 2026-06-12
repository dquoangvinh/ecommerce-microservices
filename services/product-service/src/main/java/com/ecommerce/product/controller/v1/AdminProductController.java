package com.ecommerce.product.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.product.model.dto.CreateProductRequest;
import com.ecommerce.product.model.dto.ProductDto;
import com.ecommerce.product.model.dto.ProductStatsDto;
import com.ecommerce.product.model.dto.UpdateProductRequest;
import com.ecommerce.product.model.entity.Product;
import com.ecommerce.product.service.AdminProductService;
import com.ecommerce.product.service.ProductService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * Admin REST Controller for Product statistics and management.
 * All endpoints require ADMIN role.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/admin/products")
@RequiredArgsConstructor
public class AdminProductController {

    private final AdminProductService adminProductService;
    private final ProductService productService;

    /**
     * Get product statistics for dashboard.
     *
     * @return Product stats including counts by status, categories, reviews
     */
    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<ProductStatsDto>> getProductStats() {
        log.debug("REST request to get product statistics");
        ProductStatsDto stats = adminProductService.getProductStats();
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    // ─── CRUD Endpoints ─────────────────────────────────────

    /**
     * List all products with optional filters and pagination.
     * Unlike the public endpoint, admin can see products in any status.
     */
    @GetMapping
    public ResponseEntity<ApiResponse<Page<ProductDto>>> getAllProducts(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID categoryId,
            @PageableDefault(size = 20) Pageable pageable) {
        log.debug("REST request to list admin products: keyword={}, status={}, categoryId={}", keyword, status, categoryId);
        Page<ProductDto> products = adminProductService.searchWithFilters(keyword, status, categoryId, pageable);
        return ResponseEntity.ok(ApiResponse.success(products));
    }

    /**
     * Get a single product by ID.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ProductDto>> getProductById(@PathVariable UUID id) {
        log.debug("REST request to get product: {}", id);
        ProductDto product = productService.getProductById(id);
        return ResponseEntity.ok(ApiResponse.success(product));
    }

    /**
     * Create a new product.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<ProductDto>> createProduct(
            @Valid @RequestBody CreateProductRequest request) {
        log.info("REST request to create product: {}", request.getName());
        ProductDto product = productService.createProduct(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(product, "Product created successfully"));
    }

    /**
     * Update an existing product.
     */
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ProductDto>> updateProduct(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateProductRequest request) {
        log.info("REST request to update product: {}", id);
        ProductDto product = productService.updateProduct(id, request);
        return ResponseEntity.ok(ApiResponse.success(product, "Product updated successfully"));
    }

    /**
     * Delete a product.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteProduct(@PathVariable UUID id) {
        log.info("REST request to delete product: {}", id);
        productService.deleteProduct(id);
        return ResponseEntity.ok(ApiResponse.success(null, "Product deleted successfully"));
    }

    /**
     * Update product status.
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<ProductDto>> updateProductStatus(
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        log.info("REST request to update product status: {} -> {}", id, body.get("status"));
        Product.ProductStatus status = Product.ProductStatus.valueOf(body.get("status"));
        ProductDto product = productService.updateProductStatus(id, status);
        return ResponseEntity.ok(ApiResponse.success(product, "Product status updated"));
    }

}
