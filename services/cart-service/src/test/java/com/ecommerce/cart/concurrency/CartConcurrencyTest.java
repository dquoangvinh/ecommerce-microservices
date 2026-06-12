package com.ecommerce.cart.concurrency;

import com.ecommerce.cart.model.Cart;
import com.ecommerce.cart.model.CartItem;
import com.ecommerce.cart.service.CartService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.mockito.stubbing.Answer;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Concurrency tests for CartService.
 *
 * These tests verify behavior under concurrent access scenarios.
 * Note: The current CartService implementation does NOT have concurrency
 * protection (no locking), so these tests document the expected behavior
 * and potential race conditions.
 *
 * Phase 8 of CHECKOUT_TESTING_ROADMAP.md
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("Cart Concurrency Tests")
class CartConcurrencyTest {

    @Mock
    private RedisTemplate<String, Object> redisTemplate;

    @Mock
    private ValueOperations<String, Object> valueOperations;

    @InjectMocks
    private CartService cartService;

    private UUID userId;
    private String cartKey;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        cartKey = "cart:" + userId;
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    }

    private CartItem createTestItem(String name, int quantity) {
        return CartItem.builder()
                .productId(UUID.randomUUID())
                .productName(name)
                .productSku("SKU-" + name.toUpperCase().replace(" ", "-"))
                .quantity(quantity)
                .unitPrice(new BigDecimal("100.00"))
                .build();
    }

    @Nested
    @DisplayName("Concurrent Add Item Tests")
    class ConcurrentAddItem {

        @Test
        @DisplayName("should handle two concurrent addItem calls for same product")
        void shouldHandleConcurrentAddSameProduct() throws InterruptedException {
            // Given: Empty cart initially
            AtomicReference<Cart> currentCart = new AtomicReference<>(null);

            // Simulate Redis get/set with shared state
            when(valueOperations.get(cartKey)).thenAnswer(invocation -> {
                Cart cart = currentCart.get();
                if (cart == null) {
                    return Cart.builder().userId(userId).build();
                }
                // Return a copy to simulate Redis serialization
                Cart copy = Cart.builder().userId(userId).build();
                cart.getItems().forEach(copy::addItem);
                return copy;
            });

            doAnswer(invocation -> {
                Cart cart = invocation.getArgument(1);
                currentCart.set(cart);
                return null;
            }).when(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));

            UUID productId = UUID.randomUUID();
            CartItem item1 = CartItem.builder()
                    .productId(productId)
                    .productName("Product A")
                    .productSku("SKU-A")
                    .quantity(2)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            CartItem item2 = CartItem.builder()
                    .productId(productId)
                    .productName("Product A")
                    .productSku("SKU-A")
                    .quantity(3)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            // When: Two concurrent addItem calls
            ExecutorService executor = Executors.newFixedThreadPool(2);
            CountDownLatch latch = new CountDownLatch(2);

            executor.submit(() -> {
                try {
                    cartService.addItem(userId, item1);
                } finally {
                    latch.countDown();
                }
            });

            executor.submit(() -> {
                try {
                    cartService.addItem(userId, item2);
                } finally {
                    latch.countDown();
                }
            });

            latch.await(5, TimeUnit.SECONDS);
            executor.shutdown();

            // Then: Final cart should have the product
            // Note: Due to race condition, quantity might be 2, 3, or 5 depending on timing
            Cart finalCart = currentCart.get();
            assertThat(finalCart).isNotNull();
            assertThat(finalCart.getItems()).isNotEmpty();

            // Verify Redis operations were called
            verify(valueOperations, atLeast(2)).get(cartKey);
            verify(valueOperations, atLeast(2)).set(eq(cartKey), any(Cart.class), any(Duration.class));
        }

        @Test
        @DisplayName("should handle concurrent addItem for different products")
        void shouldHandleConcurrentAddDifferentProducts() throws InterruptedException {
            // Given: Empty cart initially
            AtomicReference<Cart> currentCart = new AtomicReference<>(null);

            when(valueOperations.get(cartKey)).thenAnswer(invocation -> {
                Cart cart = currentCart.get();
                if (cart == null) {
                    return Cart.builder().userId(userId).build();
                }
                Cart copy = Cart.builder().userId(userId).build();
                cart.getItems().forEach(copy::addItem);
                return copy;
            });

            doAnswer(invocation -> {
                Cart cart = invocation.getArgument(1);
                currentCart.set(cart);
                return null;
            }).when(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));

            CartItem itemA = createTestItem("Product A", 1);
            CartItem itemB = createTestItem("Product B", 1);

            // When: Two concurrent addItem calls for different products
            ExecutorService executor = Executors.newFixedThreadPool(2);
            CountDownLatch latch = new CountDownLatch(2);

            executor.submit(() -> {
                try {
                    cartService.addItem(userId, itemA);
                } finally {
                    latch.countDown();
                }
            });

            executor.submit(() -> {
                try {
                    cartService.addItem(userId, itemB);
                } finally {
                    latch.countDown();
                }
            });

            latch.await(5, TimeUnit.SECONDS);
            executor.shutdown();

            // Then: Final cart state depends on race condition
            // One item might overwrite the other due to GET-then-SET pattern
            Cart finalCart = currentCart.get();
            assertThat(finalCart).isNotNull();
            // Due to race condition, we might have 1 or 2 items
            assertThat(finalCart.getItems().size()).isBetween(1, 2);
        }
    }

    @Nested
    @DisplayName("Concurrent Update and Remove Tests")
    class ConcurrentUpdateRemove {

        @Test
        @DisplayName("should handle update quantity while another request removing")
        void shouldHandleUpdateWhileRemoving() throws InterruptedException {
            // Given: Cart with one item
            UUID productId = UUID.randomUUID();
            Cart initialCart = Cart.builder().userId(userId).build();
            CartItem item = CartItem.builder()
                    .productId(productId)
                    .productName("Product A")
                    .productSku("SKU-A")
                    .quantity(5)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();
            initialCart.addItem(item);

            AtomicReference<Cart> currentCart = new AtomicReference<>(initialCart);

            when(valueOperations.get(cartKey)).thenAnswer(invocation -> {
                Cart cart = currentCart.get();
                Cart copy = Cart.builder().userId(userId).build();
                cart.getItems().forEach(copy::addItem);
                return copy;
            });

            doAnswer(invocation -> {
                Cart cart = invocation.getArgument(1);
                currentCart.set(cart);
                return null;
            }).when(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));

            // When: Concurrent update and remove
            ExecutorService executor = Executors.newFixedThreadPool(2);
            CountDownLatch latch = new CountDownLatch(2);

            // Thread 1: Update quantity to 10
            executor.submit(() -> {
                try {
                    cartService.updateItemQuantity(userId, productId, 10);
                } finally {
                    latch.countDown();
                }
            });

            // Thread 2: Remove the item
            executor.submit(() -> {
                try {
                    cartService.removeItem(userId, productId);
                } finally {
                    latch.countDown();
                }
            });

            latch.await(5, TimeUnit.SECONDS);
            executor.shutdown();

            // Then: Final state depends on which operation completes last
            // Item might be removed with 0 items, or present with quantity 10
            Cart finalCart = currentCart.get();
            assertThat(finalCart).isNotNull();

            if (finalCart.getItems().isEmpty()) {
                // Remove won the race
                assertThat(finalCart.getTotalItems()).isZero();
            } else {
                // Update won the race
                assertThat(finalCart.getItems().get(0).getQuantity()).isEqualTo(10);
            }
        }

        @Test
        @DisplayName("should handle multiple rapid quantity updates")
        void shouldHandleRapidQuantityUpdates() throws InterruptedException {
            // Given: Cart with one item
            UUID productId = UUID.randomUUID();
            Cart initialCart = Cart.builder().userId(userId).build();
            CartItem item = CartItem.builder()
                    .productId(productId)
                    .productName("Product A")
                    .productSku("SKU-A")
                    .quantity(1)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();
            initialCart.addItem(item);

            AtomicReference<Cart> currentCart = new AtomicReference<>(initialCart);
            AtomicInteger updateCount = new AtomicInteger(0);

            when(valueOperations.get(cartKey)).thenAnswer(invocation -> {
                Cart cart = currentCart.get();
                Cart copy = Cart.builder().userId(userId).build();
                cart.getItems().forEach(copy::addItem);
                return copy;
            });

            doAnswer(invocation -> {
                Cart cart = invocation.getArgument(1);
                currentCart.set(cart);
                updateCount.incrementAndGet();
                return null;
            }).when(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));

            // When: 5 concurrent quantity updates
            int numThreads = 5;
            ExecutorService executor = Executors.newFixedThreadPool(numThreads);
            CountDownLatch latch = new CountDownLatch(numThreads);

            for (int i = 1; i <= numThreads; i++) {
                final int quantity = i * 2; // 2, 4, 6, 8, 10
                executor.submit(() -> {
                    try {
                        cartService.updateItemQuantity(userId, productId, quantity);
                    } finally {
                        latch.countDown();
                    }
                });
            }

            latch.await(5, TimeUnit.SECONDS);
            executor.shutdown();

            // Then: All updates should have been attempted
            assertThat(updateCount.get()).isEqualTo(numThreads);

            // Final quantity should be one of the update values
            Cart finalCart = currentCart.get();
            assertThat(finalCart.getItems()).hasSize(1);
            int finalQuantity = finalCart.getItems().get(0).getQuantity();
            assertThat(finalQuantity).isIn(2, 4, 6, 8, 10);
        }
    }

    @Nested
    @DisplayName("Clear Cart Concurrency Tests")
    class ClearCartConcurrency {

        @Test
        @DisplayName("should handle addItem during clearCart")
        void shouldHandleAddDuringClear() throws InterruptedException {
            // Given: Cart with items
            Cart initialCart = Cart.builder().userId(userId).build();
            initialCart.addItem(createTestItem("Existing", 1));

            AtomicReference<Cart> currentCart = new AtomicReference<>(initialCart);

            when(valueOperations.get(cartKey)).thenAnswer(invocation -> {
                Cart cart = currentCart.get();
                if (cart == null) {
                    return Cart.builder().userId(userId).build();
                }
                Cart copy = Cart.builder().userId(userId).build();
                cart.getItems().forEach(copy::addItem);
                return copy;
            });

            doAnswer(invocation -> {
                Cart cart = invocation.getArgument(1);
                currentCart.set(cart);
                return null;
            }).when(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));

            doAnswer(invocation -> {
                currentCart.set(null);
                return true;
            }).when(redisTemplate).delete(cartKey);

            CartItem newItem = createTestItem("New Item", 2);

            // When: Concurrent clear and add
            ExecutorService executor = Executors.newFixedThreadPool(2);
            CountDownLatch latch = new CountDownLatch(2);

            executor.submit(() -> {
                try {
                    cartService.clearCart(userId);
                } finally {
                    latch.countDown();
                }
            });

            executor.submit(() -> {
                try {
                    // Small delay to increase chance of race
                    Thread.sleep(1);
                    cartService.addItem(userId, newItem);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    latch.countDown();
                }
            });

            latch.await(5, TimeUnit.SECONDS);
            executor.shutdown();

            // Then: Either cart is empty (clear won) or has new item (add won)
            Cart finalCart = currentCart.get();
            // Cart might be null (cleared) or contain the new item
            if (finalCart != null && !finalCart.getItems().isEmpty()) {
                assertThat(finalCart.getItems().get(0).getProductName()).isEqualTo("New Item");
            }
        }
    }

    @Nested
    @DisplayName("Race Condition Documentation Tests")
    class RaceConditionDocumentation {

        @Test
        @DisplayName("should demonstrate lost update problem without locking")
        void shouldDemonstrateLostUpdateProblem() throws InterruptedException {
            // This test documents the lost update problem in the current implementation
            // Given: Empty cart
            AtomicReference<Cart> currentCart = new AtomicReference<>(null);
            AtomicInteger getCount = new AtomicInteger(0);
            AtomicInteger setCount = new AtomicInteger(0);

            when(valueOperations.get(cartKey)).thenAnswer(invocation -> {
                getCount.incrementAndGet();
                Cart cart = currentCart.get();
                if (cart == null) {
                    return Cart.builder().userId(userId).build();
                }
                Cart copy = Cart.builder().userId(userId).build();
                cart.getItems().forEach(copy::addItem);
                return copy;
            });

            doAnswer(invocation -> {
                setCount.incrementAndGet();
                Cart cart = invocation.getArgument(1);
                currentCart.set(cart);
                return null;
            }).when(valueOperations).set(eq(cartKey), any(Cart.class), any(Duration.class));

            // When: 10 concurrent adds of different products
            int numThreads = 10;
            ExecutorService executor = Executors.newFixedThreadPool(numThreads);
            CountDownLatch startLatch = new CountDownLatch(1);
            CountDownLatch doneLatch = new CountDownLatch(numThreads);

            for (int i = 0; i < numThreads; i++) {
                final int index = i;
                executor.submit(() -> {
                    try {
                        startLatch.await(); // Wait for all threads to be ready
                        cartService.addItem(userId, createTestItem("Product " + index, 1));
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    } finally {
                        doneLatch.countDown();
                    }
                });
            }

            // Release all threads at once
            startLatch.countDown();
            doneLatch.await(5, TimeUnit.SECONDS);
            executor.shutdown();

            // Then: Due to race conditions, not all items may be present
            // This documents the expected behavior with the current non-atomic implementation
            Cart finalCart = currentCart.get();
            assertThat(finalCart).isNotNull();

            // We expect 10 get calls and 10 set calls
            assertThat(getCount.get()).isEqualTo(numThreads);
            assertThat(setCount.get()).isEqualTo(numThreads);

            // But due to race conditions, final cart may have fewer items
            // This is expected behavior - documenting the limitation
            int itemCount = finalCart.getItems().size();
            // Item count will typically be less than numThreads due to lost updates
            assertThat(itemCount).isLessThanOrEqualTo(numThreads);

            // Log the race condition result for awareness
            System.out.println("Race condition test: " + itemCount + "/" + numThreads +
                    " items preserved (lost updates: " + (numThreads - itemCount) + ")");
        }
    }
}
