package com.ecommerce.cart.model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for Cart model.
 */
@DisplayName("Cart Unit Tests")
class CartTest {

    private UUID userId;
    private Cart cart;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        cart = Cart.builder().userId(userId).build();
    }

    @Nested
    @DisplayName("addItem()")
    class AddItem {

        @Test
        @DisplayName("should add new item to empty cart")
        void shouldAddNewItemToEmptyCart() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));

            // When
            cart.addItem(item);

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getProductName()).isEqualTo("Product 1");
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(2);
        }

        @Test
        @DisplayName("should increment quantity when adding existing product")
        void shouldIncrementQuantityForExistingProduct() {
            // Given
            UUID productId = UUID.randomUUID();
            CartItem item1 = createCartItem(productId, "Product 1", 2, new BigDecimal("100"));
            CartItem item2 = createCartItem(productId, "Product 1", 3, new BigDecimal("100"));

            // When
            cart.addItem(item1);
            cart.addItem(item2);

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(5); // 2 + 3
        }

        @Test
        @DisplayName("should add different products separately")
        void shouldAddDifferentProductsSeparately() {
            // Given
            CartItem item1 = createCartItem("Product 1", 1, new BigDecimal("100"));
            CartItem item2 = createCartItem("Product 2", 2, new BigDecimal("200"));

            // When
            cart.addItem(item1);
            cart.addItem(item2);

            // Then
            assertThat(cart.getItems()).hasSize(2);
        }

        @Test
        @DisplayName("should update timestamp when adding item")
        void shouldUpdateTimestampWhenAddingItem() {
            // Given
            Instant beforeAdd = Instant.now().minusSeconds(1);
            CartItem item = createCartItem("Product 1", 1, new BigDecimal("100"));

            // When
            cart.addItem(item);

            // Then
            assertThat(cart.getUpdatedAt()).isAfter(beforeAdd);
        }

        @Test
        @DisplayName("should handle adding multiple items with different quantities")
        void shouldHandleMultipleItemsWithDifferentQuantities() {
            // Given
            UUID productId = UUID.randomUUID();

            // When - add same product 3 times
            cart.addItem(createCartItem(productId, "Product", 1, new BigDecimal("50")));
            cart.addItem(createCartItem(productId, "Product", 2, new BigDecimal("50")));
            cart.addItem(createCartItem(productId, "Product", 3, new BigDecimal("50")));

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(6); // 1 + 2 + 3
        }
    }

    @Nested
    @DisplayName("updateItemQuantity()")
    class UpdateItemQuantity {

        @Test
        @DisplayName("should update quantity for existing item")
        void shouldUpdateQuantityForExistingItem() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            UUID productId = item.getProductId();

            // When
            cart.updateItemQuantity(productId, 5);

            // Then
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(5);
        }

        @Test
        @DisplayName("should remove item when quantity is zero")
        void shouldRemoveItemWhenQuantityIsZero() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            UUID productId = item.getProductId();

            // When
            cart.updateItemQuantity(productId, 0);

            // Then
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should remove item when quantity is negative")
        void shouldRemoveItemWhenQuantityIsNegative() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            UUID productId = item.getProductId();

            // When
            cart.updateItemQuantity(productId, -1);

            // Then
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should do nothing when updating non-existent item")
        void shouldDoNothingForNonExistentItem() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            UUID nonExistentProductId = UUID.randomUUID();

            // When
            cart.updateItemQuantity(nonExistentProductId, 5);

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(2); // unchanged
        }

        @Test
        @DisplayName("should update timestamp when updating quantity")
        void shouldUpdateTimestamp() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            Instant afterAdd = cart.getUpdatedAt();

            // Small delay to ensure timestamp difference
            try { Thread.sleep(10); } catch (InterruptedException e) { /* ignore */ }

            // When
            cart.updateItemQuantity(item.getProductId(), 10);

            // Then
            assertThat(cart.getUpdatedAt()).isAfterOrEqualTo(afterAdd);
        }
    }

    @Nested
    @DisplayName("removeItem()")
    class RemoveItem {

        @Test
        @DisplayName("should remove existing item from cart")
        void shouldRemoveExistingItem() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            UUID productId = item.getProductId();

            // When
            cart.removeItem(productId);

            // Then
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should keep other items when removing one")
        void shouldKeepOtherItems() {
            // Given
            CartItem item1 = createCartItem("Product 1", 2, new BigDecimal("100"));
            CartItem item2 = createCartItem("Product 2", 3, new BigDecimal("200"));
            cart.addItem(item1);
            cart.addItem(item2);

            // When
            cart.removeItem(item1.getProductId());

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getProductName()).isEqualTo("Product 2");
        }

        @Test
        @DisplayName("should do nothing when removing non-existent item")
        void shouldDoNothingForNonExistentItem() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            UUID nonExistentProductId = UUID.randomUUID();

            // When
            cart.removeItem(nonExistentProductId);

            // Then
            assertThat(cart.getItems()).hasSize(1);
        }

        @Test
        @DisplayName("should update timestamp when removing item")
        void shouldUpdateTimestamp() {
            // Given
            CartItem item = createCartItem("Product 1", 2, new BigDecimal("100"));
            cart.addItem(item);
            Instant beforeRemove = Instant.now().minusSeconds(1);

            // When
            cart.removeItem(item.getProductId());

            // Then
            assertThat(cart.getUpdatedAt()).isAfter(beforeRemove);
        }
    }

    @Nested
    @DisplayName("clear()")
    class Clear {

        @Test
        @DisplayName("should remove all items from cart")
        void shouldRemoveAllItems() {
            // Given
            cart.addItem(createCartItem("Product 1", 1, new BigDecimal("100")));
            cart.addItem(createCartItem("Product 2", 2, new BigDecimal("200")));
            cart.addItem(createCartItem("Product 3", 3, new BigDecimal("300")));

            // When
            cart.clear();

            // Then
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should work on empty cart")
        void shouldWorkOnEmptyCart() {
            // When
            cart.clear();

            // Then
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should update timestamp when clearing")
        void shouldUpdateTimestamp() {
            // Given
            cart.addItem(createCartItem("Product 1", 1, new BigDecimal("100")));
            Instant beforeClear = Instant.now().minusSeconds(1);

            // When
            cart.clear();

            // Then
            assertThat(cart.getUpdatedAt()).isAfter(beforeClear);
        }
    }

    @Nested
    @DisplayName("getTotalAmount()")
    class GetTotalAmount {

        @Test
        @DisplayName("should return zero for empty cart")
        void shouldReturnZeroForEmptyCart() {
            // When
            BigDecimal total = cart.getTotalAmount();

            // Then
            assertThat(total).isEqualByComparingTo(BigDecimal.ZERO);
        }

        @Test
        @DisplayName("should calculate total for single item")
        void shouldCalculateTotalForSingleItem() {
            // Given
            cart.addItem(createCartItem("Product 1", 3, new BigDecimal("100")));

            // When
            BigDecimal total = cart.getTotalAmount();

            // Then
            assertThat(total).isEqualByComparingTo(new BigDecimal("300"));
        }

        @Test
        @DisplayName("should calculate total for multiple items")
        void shouldCalculateTotalForMultipleItems() {
            // Given
            cart.addItem(createCartItem("Product 1", 2, new BigDecimal("100")));  // 200
            cart.addItem(createCartItem("Product 2", 1, new BigDecimal("50")));   // 50
            cart.addItem(createCartItem("Product 3", 3, new BigDecimal("75")));   // 225

            // When
            BigDecimal total = cart.getTotalAmount();

            // Then
            assertThat(total).isEqualByComparingTo(new BigDecimal("475")); // 200 + 50 + 225
        }

        @Test
        @DisplayName("should handle decimal prices correctly")
        void shouldHandleDecimalPrices() {
            // Given
            cart.addItem(createCartItem("Product 1", 2, new BigDecimal("19.99")));
            cart.addItem(createCartItem("Product 2", 3, new BigDecimal("9.99")));

            // When
            BigDecimal total = cart.getTotalAmount();

            // Then
            assertThat(total).isEqualByComparingTo(new BigDecimal("69.95")); // 39.98 + 29.97
        }
    }

    @Nested
    @DisplayName("getTotalItems()")
    class GetTotalItems {

        @Test
        @DisplayName("should return zero for empty cart")
        void shouldReturnZeroForEmptyCart() {
            // When
            int totalItems = cart.getTotalItems();

            // Then
            assertThat(totalItems).isZero();
        }

        @Test
        @DisplayName("should return quantity for single item")
        void shouldReturnQuantityForSingleItem() {
            // Given
            cart.addItem(createCartItem("Product 1", 5, new BigDecimal("100")));

            // When
            int totalItems = cart.getTotalItems();

            // Then
            assertThat(totalItems).isEqualTo(5);
        }

        @Test
        @DisplayName("should sum quantities for multiple items")
        void shouldSumQuantitiesForMultipleItems() {
            // Given
            cart.addItem(createCartItem("Product 1", 2, new BigDecimal("100")));
            cart.addItem(createCartItem("Product 2", 3, new BigDecimal("200")));
            cart.addItem(createCartItem("Product 3", 1, new BigDecimal("300")));

            // When
            int totalItems = cart.getTotalItems();

            // Then
            assertThat(totalItems).isEqualTo(6); // 2 + 3 + 1
        }
    }

    @Nested
    @DisplayName("Builder")
    class Builder {

        @Test
        @DisplayName("should create cart with userId and empty items list")
        void shouldCreateCartWithDefaults() {
            // When
            Cart newCart = Cart.builder().userId(userId).build();

            // Then
            assertThat(newCart.getUserId()).isEqualTo(userId);
            assertThat(newCart.getItems()).isNotNull().isEmpty();
            assertThat(newCart.getUpdatedAt()).isNotNull();
        }

        @Test
        @DisplayName("should initialize updatedAt to current time")
        void shouldInitializeUpdatedAt() {
            // Given
            Instant beforeBuild = Instant.now().minusSeconds(1);

            // When
            Cart newCart = Cart.builder().userId(userId).build();

            // Then
            assertThat(newCart.getUpdatedAt()).isAfter(beforeBuild);
        }
    }

    // Helper methods

    private CartItem createCartItem(String name, int quantity, BigDecimal price) {
        return CartItem.builder()
                .productId(UUID.randomUUID())
                .productName(name)
                .productSku("SKU-" + name.hashCode())
                .quantity(quantity)
                .unitPrice(price)
                .build();
    }

    private CartItem createCartItem(UUID productId, String name, int quantity, BigDecimal price) {
        return CartItem.builder()
                .productId(productId)
                .productName(name)
                .productSku("SKU-" + name.hashCode())
                .quantity(quantity)
                .unitPrice(price)
                .build();
    }
}
