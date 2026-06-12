package com.ecommerce.cart.service;

import com.ecommerce.cart.client.ProductClient;
import com.ecommerce.cart.model.Cart;
import com.ecommerce.cart.model.CartItem;
import com.ecommerce.cart.model.dto.AddToCartRequest;
import com.ecommerce.cart.model.dto.ProductInfo;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.SerializationException;
import org.springframework.stereotype.Service;
import java.time.Duration;
import java.util.UUID;

/**
 * Cart service with production-ready Redis caching.
 *
 * <p>Implements best practices for cache management:</p>
 * <ul>
 *   <li><b>Key Versioning:</b> Uses versioned keys (cart:v2:) for schema evolution</li>
 *   <li><b>Graceful Degradation:</b> Returns empty cart on deserialization errors</li>
 *   <li><b>TTL Strategy:</b> 30-day expiration to prevent stale data accumulation</li>
 * </ul>
 *
 * @see <a href="https://redis.io/glossary/cache-invalidation/">Redis Cache Invalidation</a>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CartService {

    /**
     * Cart key prefix with version number.
     * Increment version when making breaking schema changes to avoid deserializing old data.
     *
     * <p>Version history:</p>
     * <ul>
     *   <li>v1: Initial version (cart:userId)</li>
     *   <li>v2: Schema with @JsonProperty mappings (cart:v2:userId)</li>
     * </ul>
     */
    private static final String CART_KEY_VERSION = "v2";
    private static final String CART_KEY_PREFIX = "cart:" + CART_KEY_VERSION + ":";

    /**
     * Cart TTL - 30 days.
     * Balances user experience (cart preserved across sessions) with data freshness.
     * Old schema data naturally expires within this window.
     */
    private static final Duration CART_TTL = Duration.ofDays(30);
    private static final int MAX_CART_ITEMS = 50;
    private static final int MAX_ITEM_QUANTITY = 99;

    private final RedisTemplate<String, Cart> cartRedisTemplate;
    private final ProductClient productClient;

    /**
     * Get cart for user with graceful degradation on deserialization errors.
     *
     * <p>If cached cart data is corrupted or uses an incompatible schema,
     * this method logs the error, deletes the corrupted data, and returns
     * an empty cart instead of failing with 500 error.</p>
     *
     * @param userId the user's UUID
     * @return the user's cart, or empty cart if not found or corrupted
     */
    public Cart getCart(UUID userId) {
        String key = CART_KEY_PREFIX + userId;

        try {
            Cart cart = cartRedisTemplate.opsForValue().get(key);
            if (cart == null) {
                log.debug("No cart found for user {}, returning empty cart", userId);
                return Cart.builder().userId(userId).build();
            }
            return cart;
        } catch (SerializationException e) {
            // Solution 4: Graceful degradation - don't crash on corrupted data
            log.warn("Failed to deserialize cart for user {}. Deleting corrupted data and returning empty cart. Error: {}",
                    userId, e.getMessage());

            // Delete corrupted data to prevent recurring errors
            try {
                cartRedisTemplate.delete(key);
                log.info("Deleted corrupted cart data for user {}", userId);
            } catch (Exception deleteError) {
                log.error("Failed to delete corrupted cart for user {}: {}", userId, deleteError.getMessage());
            }

            return Cart.builder().userId(userId).build();
        } catch (Exception e) {
            // Catch any other Redis errors
            log.error("Unexpected error fetching cart for user {}: {}", userId, e.getMessage(), e);
            return Cart.builder().userId(userId).build();
        }
    }

    public Cart addItem(UUID userId, CartItem item) {
        log.info("Adding item to cart for user: {}", userId);
        Cart cart = getCart(userId);
        validateCartLimits(cart, item);
        cart.addItem(item);
        saveCart(cart);
        return cart;
    }

    /**
     * Add item to cart using AddToCartRequest.
     * Fetches product details from product-service automatically.
     */
    public Cart addItem(UUID userId, AddToCartRequest request) {
        log.info("Adding item to cart for user: {}, productId: {}", userId, request.getProductId());

        // Fetch product details from product-service
        ProductInfo product = productClient.getProduct(request.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", request.getProductId()));

        // Build CartItem with product details
        CartItem item = CartItem.builder()
                .productId(product.getId())
                .productName(product.getName())
                .productSlug(product.getSlug())
                .productSku(product.getSku())
                .productImageUrl(product.getPrimaryImageUrl())
                .quantity(request.getQuantity())
                .unitPrice(product.getPrice())
                .build();

        Cart cart = getCart(userId);
        validateCartLimits(cart, item);
        cart.addItem(item);
        saveCart(cart);
        return cart;
    }

    public Cart updateItemQuantity(UUID userId, UUID productId, int quantity) {
        log.info("Updating item quantity in cart for user: {}", userId);
        if (quantity > MAX_ITEM_QUANTITY) {
            throw new BusinessException("Quantity cannot exceed " + MAX_ITEM_QUANTITY);
        }
        Cart cart = getCart(userId);
        cart.updateItemQuantity(productId, quantity);
        saveCart(cart);
        return cart;
    }

    public Cart removeItem(UUID userId, UUID productId) {
        log.info("Removing item from cart for user: {}", userId);
        Cart cart = getCart(userId);
        cart.removeItem(productId);
        saveCart(cart);
        return cart;
    }

    /**
     * Clear cart for user with error handling.
     *
     * @param userId the user's UUID
     */
    public void clearCart(UUID userId) {
        log.info("Clearing cart for user: {}", userId);
        String key = CART_KEY_PREFIX + userId;

        try {
            Boolean deleted = cartRedisTemplate.delete(key);
            if (Boolean.TRUE.equals(deleted)) {
                log.debug("Cart cleared for user {}", userId);
            } else {
                log.debug("No cart to clear for user {}", userId);
            }
        } catch (Exception e) {
            log.error("Failed to clear cart for user {}: {}", userId, e.getMessage(), e);
            // Don't throw - clearing cart is not critical if it fails
            // Cart will expire naturally via TTL
        }
    }

    /**
     * Validate cart limits before adding an item.
     * Checks max unique items and max quantity per item.
     */
    private void validateCartLimits(Cart cart, CartItem newItem) {
        // Check max unique items (only if adding a new product, not incrementing existing)
        boolean isNewItem = cart.getItems().stream()
                .noneMatch(i -> i.getProductId().equals(newItem.getProductId()));
        if (isNewItem && cart.getItems().size() >= MAX_CART_ITEMS) {
            throw new BusinessException("Cart cannot exceed " + MAX_CART_ITEMS + " unique items");
        }

        // Check max quantity per item (existing qty + new qty)
        int existingQty = cart.getItems().stream()
                .filter(i -> i.getProductId().equals(newItem.getProductId()))
                .mapToInt(CartItem::getQuantity)
                .findFirst()
                .orElse(0);
        int totalQty = existingQty + newItem.getQuantity();
        if (totalQty > MAX_ITEM_QUANTITY) {
            throw new BusinessException("Quantity for this item cannot exceed " + MAX_ITEM_QUANTITY);
        }
    }

    /**
     * Save cart to Redis with error handling.
     *
     * <p>If save fails, logs error but doesn't throw exception to avoid
     * breaking the user flow. Cart data will be regenerated on next addItem.</p>
     *
     * @param cart the cart to save
     */
    private void saveCart(Cart cart) {
        String key = CART_KEY_PREFIX + cart.getUserId();

        try {
            cartRedisTemplate.opsForValue().set(key, cart, CART_TTL);
            log.debug("Cart saved for user {} with TTL {} days", cart.getUserId(), CART_TTL.toDays());
        } catch (SerializationException e) {
            log.error("Failed to serialize cart for user {}: {}", cart.getUserId(), e.getMessage());
            // Don't throw - let the operation continue
            // User can retry adding to cart
        } catch (Exception e) {
            log.error("Failed to save cart for user {}: {}", cart.getUserId(), e.getMessage(), e);
            // Don't throw - let the operation continue
        }
    }
}
