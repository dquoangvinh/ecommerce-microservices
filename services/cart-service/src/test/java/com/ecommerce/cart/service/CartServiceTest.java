package com.ecommerce.cart.service;

import com.ecommerce.cart.model.Cart;
import com.ecommerce.cart.model.CartItem;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Unit tests for CartService.
 * Tests business logic with mocked Redis operations.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("CartService Unit Tests")
class CartServiceTest {

    @Mock
    private RedisTemplate<String, Object> redisTemplate;

    @Mock
    private ValueOperations<String, Object> valueOperations;

    @InjectMocks
    private CartService cartService;

    @Captor
    private ArgumentCaptor<Cart> cartCaptor;

    @Captor
    private ArgumentCaptor<String> keyCaptor;

    @Captor
    private ArgumentCaptor<Duration> durationCaptor;

    private UUID userId;
    private String cartKey;
    private CartItem testItem;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        cartKey = "cart:" + userId;

        testItem = CartItem.builder()
                .productId(UUID.randomUUID())
                .productName("Test Product")
                .productSku("SKU-001")
                .productImageUrl("https://example.com/image.jpg")
                .quantity(2)
                .unitPrice(new BigDecimal("100.00"))
                .build();

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    }

    @Nested
    @DisplayName("getCart()")
    class GetCart {

        @Test
        @DisplayName("should return existing cart from Redis")
        void shouldReturnExistingCart() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.getCart(userId);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getUserId()).isEqualTo(userId);
            assertThat(result.getItems()).hasSize(1);
            verify(valueOperations).get(cartKey);
        }

        @Test
        @DisplayName("should return empty cart when not found in Redis")
        void shouldReturnEmptyCartWhenNotFound() {
            // Given
            when(valueOperations.get(cartKey)).thenReturn(null);

            // When
            Cart result = cartService.getCart(userId);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getUserId()).isEqualTo(userId);
            assertThat(result.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should use correct cart key format")
        void shouldUseCorrectKeyFormat() {
            // Given
            when(valueOperations.get(anyString())).thenReturn(null);

            // When
            cartService.getCart(userId);

            // Then
            verify(valueOperations).get(keyCaptor.capture());
            assertThat(keyCaptor.getValue()).isEqualTo("cart:" + userId);
        }
    }

    @Nested
    @DisplayName("addItem()")
    class AddItem {

        @Test
        @DisplayName("should add item to empty cart")
        void shouldAddItemToEmptyCart() {
            // Given
            when(valueOperations.get(cartKey)).thenReturn(null);

            // When
            Cart result = cartService.addItem(userId, testItem);

            // Then
            assertThat(result.getItems()).hasSize(1);
            assertThat(result.getItems().get(0).getProductId()).isEqualTo(testItem.getProductId());
            assertThat(result.getItems().get(0).getQuantity()).isEqualTo(2);

            verify(valueOperations).set(eq(cartKey), cartCaptor.capture(), any(Duration.class));
            assertThat(cartCaptor.getValue().getItems()).hasSize(1);
        }

        @Test
        @DisplayName("should increment quantity when product already exists")
        void shouldIncrementQuantityForExistingProduct() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            CartItem existingItem = CartItem.builder()
                    .productId(testItem.getProductId())
                    .productName(testItem.getProductName())
                    .productSku(testItem.getProductSku())
                    .quantity(3)
                    .unitPrice(testItem.getUnitPrice())
                    .build();
            existingCart.addItem(existingItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.addItem(userId, testItem);

            // Then
            assertThat(result.getItems()).hasSize(1);
            assertThat(result.getItems().get(0).getQuantity()).isEqualTo(5); // 3 + 2
        }

        @Test
        @DisplayName("should save cart with 30-day TTL")
        void shouldSaveCartWith30DayTTL() {
            // Given
            when(valueOperations.get(cartKey)).thenReturn(null);

            // When
            cartService.addItem(userId, testItem);

            // Then
            verify(valueOperations).set(anyString(), any(Cart.class), durationCaptor.capture());
            assertThat(durationCaptor.getValue()).isEqualTo(Duration.ofDays(30));
        }

        @Test
        @DisplayName("should add different products separately")
        void shouldAddDifferentProductsSeparately() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            CartItem newItem = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Different Product")
                    .productSku("SKU-002")
                    .quantity(1)
                    .unitPrice(new BigDecimal("50.00"))
                    .build();

            // When
            Cart result = cartService.addItem(userId, newItem);

            // Then
            assertThat(result.getItems()).hasSize(2);
        }
    }

    @Nested
    @DisplayName("updateItemQuantity()")
    class UpdateItemQuantity {

        @Test
        @DisplayName("should update quantity for existing item")
        void shouldUpdateQuantity() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.updateItemQuantity(userId, testItem.getProductId(), 10);

            // Then
            assertThat(result.getItems().get(0).getQuantity()).isEqualTo(10);
            verify(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));
        }

        @Test
        @DisplayName("should remove item when quantity is zero")
        void shouldRemoveItemWhenQuantityIsZero() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.updateItemQuantity(userId, testItem.getProductId(), 0);

            // Then
            assertThat(result.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should remove item when quantity is negative")
        void shouldRemoveItemWhenQuantityIsNegative() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.updateItemQuantity(userId, testItem.getProductId(), -5);

            // Then
            assertThat(result.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should do nothing for non-existent item")
        void shouldDoNothingForNonExistentItem() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            UUID nonExistentProductId = UUID.randomUUID();

            // When
            Cart result = cartService.updateItemQuantity(userId, nonExistentProductId, 10);

            // Then
            assertThat(result.getItems()).hasSize(1);
            assertThat(result.getItems().get(0).getQuantity()).isEqualTo(2); // unchanged
        }

        @Test
        @DisplayName("should save cart after update")
        void shouldSaveCartAfterUpdate() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            cartService.updateItemQuantity(userId, testItem.getProductId(), 5);

            // Then
            verify(valueOperations).set(eq(cartKey), any(Cart.class), eq(Duration.ofDays(30)));
        }
    }

    @Nested
    @DisplayName("removeItem()")
    class RemoveItem {

        @Test
        @DisplayName("should remove existing item from cart")
        void shouldRemoveExistingItem() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.removeItem(userId, testItem.getProductId());

            // Then
            assertThat(result.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should keep other items when removing one")
        void shouldKeepOtherItems() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            CartItem item1 = testItem;
            CartItem item2 = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Other Product")
                    .productSku("SKU-002")
                    .quantity(1)
                    .unitPrice(new BigDecimal("50.00"))
                    .build();
            existingCart.addItem(item1);
            existingCart.addItem(item2);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.removeItem(userId, item1.getProductId());

            // Then
            assertThat(result.getItems()).hasSize(1);
            assertThat(result.getItems().get(0).getProductId()).isEqualTo(item2.getProductId());
        }

        @Test
        @DisplayName("should save cart after removal")
        void shouldSaveCartAfterRemoval() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            cartService.removeItem(userId, testItem.getProductId());

            // Then
            verify(valueOperations).set(eq(cartKey), any(Cart.class), eq(Duration.ofDays(30)));
        }

        @Test
        @DisplayName("should handle removal of non-existent item")
        void shouldHandleRemovalOfNonExistentItem() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(testItem);
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.removeItem(userId, UUID.randomUUID());

            // Then
            assertThat(result.getItems()).hasSize(1); // unchanged
        }
    }

    @Nested
    @DisplayName("clearCart()")
    class ClearCart {

        @Test
        @DisplayName("should delete cart key from Redis")
        void shouldDeleteCartKey() {
            // When
            cartService.clearCart(userId);

            // Then
            verify(redisTemplate).delete(cartKey);
        }

        @Test
        @DisplayName("should use correct key format when clearing")
        void shouldUseCorrectKeyFormat() {
            // When
            cartService.clearCart(userId);

            // Then
            verify(redisTemplate).delete(keyCaptor.capture());
            assertThat(keyCaptor.getValue()).isEqualTo("cart:" + userId);
        }

        @Test
        @DisplayName("should handle clearing non-existent cart")
        void shouldHandleClearingNonExistentCart() {
            // Given
            when(redisTemplate.delete(cartKey)).thenReturn(false);

            // When - should not throw
            cartService.clearCart(userId);

            // Then
            verify(redisTemplate).delete(cartKey);
        }
    }

    @Nested
    @DisplayName("Cart Calculations")
    class CartCalculations {

        @Test
        @DisplayName("should calculate correct total amount")
        void shouldCalculateCorrectTotalAmount() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Product 1")
                    .productSku("SKU-001")
                    .quantity(2)
                    .unitPrice(new BigDecimal("100.00"))
                    .build());
            existingCart.addItem(CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Product 2")
                    .productSku("SKU-002")
                    .quantity(3)
                    .unitPrice(new BigDecimal("50.00"))
                    .build());
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.getCart(userId);

            // Then
            assertThat(result.getTotalAmount()).isEqualByComparingTo(new BigDecimal("350.00")); // (2*100) + (3*50)
        }

        @Test
        @DisplayName("should calculate correct total items")
        void shouldCalculateCorrectTotalItems() {
            // Given
            Cart existingCart = Cart.builder().userId(userId).build();
            existingCart.addItem(CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Product 1")
                    .productSku("SKU-001")
                    .quantity(2)
                    .unitPrice(new BigDecimal("100.00"))
                    .build());
            existingCart.addItem(CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Product 2")
                    .productSku("SKU-002")
                    .quantity(3)
                    .unitPrice(new BigDecimal("50.00"))
                    .build());
            when(valueOperations.get(cartKey)).thenReturn(existingCart);

            // When
            Cart result = cartService.getCart(userId);

            // Then
            assertThat(result.getTotalItems()).isEqualTo(5); // 2 + 3
        }
    }
}
