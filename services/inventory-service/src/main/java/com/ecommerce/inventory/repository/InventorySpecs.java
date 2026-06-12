package com.ecommerce.inventory.repository;

import com.ecommerce.inventory.model.entity.InventoryItem;
import org.springframework.data.jpa.domain.Specification;

import java.util.UUID;

/**
 * Reusable Specification factory for {@link InventoryItem} queries.
 *
 * <p>Each method returns a single-responsibility, composable specification.
 * Compose with {@link Specification#allOf} or {@code .and()} / {@code .or()}.</p>
 *
 * @see Specification#allOf(Iterable)
 * @see Specification#unrestricted()
 */
public final class InventorySpecs {

    private InventorySpecs() {
    }

    /**
     * SKU contains the search term (case-insensitive).
     */
    public static Specification<InventoryItem> skuContains(String search) {
        return (root, query, cb) ->
                cb.like(cb.lower(root.get("sku")), "%" + search.toLowerCase() + "%");
    }

    /**
     * Product name contains the search term (case-insensitive).
     * Name is denormalized from product-service via Kafka — see
     * {@code ProductCatalogEventConsumer}.
     */
    public static Specification<InventoryItem> productNameContains(String search) {
        return (root, query, cb) ->
                cb.like(cb.lower(root.get("productName")), "%" + search.toLowerCase() + "%");
    }

    /**
     * Product ID matches exactly (for UUID search).
     */
    public static Specification<InventoryItem> hasProductId(UUID productId) {
        return (root, query, cb) -> cb.equal(root.get("productId"), productId);
    }

    /**
     * Full-text search across:
     * <ul>
     *   <li>SKU (partial, case-insensitive)</li>
     *   <li>Product name (partial, case-insensitive) — matches the placeholder
     *       contract "Tên sản phẩm, ID hoặc SKU" in the admin UI.</li>
     *   <li>Product ID (exact UUID match, when the term parses as a UUID)</li>
     * </ul>
     * Composed with OR so any single match returns the row.
     */
    public static Specification<InventoryItem> matchesSearch(String search) {
        UUID productUuid = null;
        try {
            productUuid = UUID.fromString(search);
        } catch (IllegalArgumentException ignored) {
        }

        Specification<InventoryItem> combined = skuContains(search).or(productNameContains(search));

        if (productUuid != null) {
            combined = combined.or(hasProductId(productUuid));
        }
        return combined;
    }

    /**
     * Inventory status equals the given value.
     */
    public static Specification<InventoryItem> hasStatus(InventoryItem.InventoryStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    /**
     * Belongs to a specific warehouse.
     */
    public static Specification<InventoryItem> inWarehouse(UUID warehouseId) {
        return (root, query, cb) -> cb.equal(root.get("warehouseId"), warehouseId);
    }
}
