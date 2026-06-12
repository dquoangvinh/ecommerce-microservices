package com.ecommerce.cart.integration;

import com.ecommerce.cart.model.Cart;
import com.ecommerce.cart.model.CartItem;
import com.ecommerce.cart.service.CartService;
import com.redis.testcontainers.RedisContainer;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/**
 * Integration tests for Cart Service with real Redis using Testcontainers.
 * Tests the full cart lifecycle: add → update → remove → clear
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Testcontainers
@EmbeddedKafka(partitions = 1, topics = {"cart.updated"})
@DisplayName("Cart Service Integration Tests")
class CartIntegrationTest {

    @Container
    @ServiceConnection
    static RedisContainer redis = new RedisContainer(DockerImageName.parse("redis:7.4-alpine"));

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        // Spring Boot 3.1+ ServiceConnection handles Redis automatically
        // But we can add additional properties here if needed
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri",
                () -> "http://localhost:8180/realms/ecommerce");
    }

    @Autowired
    private CartService cartService;

    @Autowired
    private RedisTemplate<String, Object> redisTemplate;

    private UUID userId;
    private CartItem testItem1;
    private CartItem testItem2;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();

        testItem1 = CartItem.builder()
                .productId(UUID.randomUUID())
                .productName("Product 1")
                .productSku("SKU-001")
                .productImageUrl("https://example.com/image1.jpg")
                .quantity(2)
                .unitPrice(new BigDecimal("100.00"))
                .build();

        testItem2 = CartItem.builder()
                .productId(UUID.randomUUID())
                .productName("Product 2")
                .productSku("SKU-002")
                .productImageUrl("https://example.com/image2.jpg")
                .quantity(1)
                .unitPrice(new BigDecimal("50.00"))
                .build();

        // Clean up any existing cart data
        cartService.clearCart(userId);
    }

    @AfterEach
    void tearDown() {
        cartService.clearCart(userId);
    }

    @Nested
    @DisplayName("Full Cart Lifecycle")
    class CartLifecycle {

        @Test
        @DisplayName("should complete full cart lifecycle: add → update → remove → clear")
        void fullCartLifecycle() {
            // 1. Add first item
            Cart cart = cartService.addItem(userId, testItem1);
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getTotalAmount()).isEqualByComparingTo(new BigDecimal("200.00"));

            // 2. Add second item
            cart = cartService.addItem(userId, testItem2);
            assertThat(cart.getItems()).hasSize(2);
            assertThat(cart.getTotalAmount()).isEqualByComparingTo(new BigDecimal("250.00"));

            // 3. Update quantity of first item
            cart = cartService.updateItemQuantity(userId, testItem1.getProductId(), 5);
            assertThat(cart.getItems().stream()
                    .filter(i -> i.getProductId().equals(testItem1.getProductId()))
                    .findFirst()
                    .map(CartItem::getQuantity)
                    .orElse(0))
                    .isEqualTo(5);
            assertThat(cart.getTotalAmount()).isEqualByComparingTo(new BigDecimal("550.00")); // 5*100 + 1*50

            // 4. Remove second item
            cart = cartService.removeItem(userId, testItem2.getProductId());
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getTotalAmount()).isEqualByComparingTo(new BigDecimal("500.00"));

            // 5. Clear cart
            cartService.clearCart(userId);
            cart = cartService.getCart(userId);
            assertThat(cart.getItems()).isEmpty();
        }
    }

    @Nested
    @DisplayName("Cart Persistence in Redis")
    class CartPersistence {

        @Test
        @DisplayName("should persist cart in Redis")
        void shouldPersistCartInRedis() {
            // Given
            cartService.addItem(userId, testItem1);

            // When
            String key = "cart:" + userId;
            Boolean exists = redisTemplate.hasKey(key);

            // Then
            assertThat(exists).isTrue();
        }

        @Test
        @DisplayName("should retrieve persisted cart from Redis")
        void shouldRetrievePersistedCart() {
            // Given
            cartService.addItem(userId, testItem1);

            // When - Create a new call to simulate fresh request
            Cart retrievedCart = cartService.getCart(userId);

            // Then
            assertThat(retrievedCart.getUserId()).isEqualTo(userId);
            assertThat(retrievedCart.getItems()).hasSize(1);
            assertThat(retrievedCart.getItems().get(0).getProductId()).isEqualTo(testItem1.getProductId());
        }

        @Test
        @DisplayName("should delete cart from Redis on clear")
        void shouldDeleteCartOnClear() {
            // Given
            cartService.addItem(userId, testItem1);
            String key = "cart:" + userId;
            assertThat(redisTemplate.hasKey(key)).isTrue();

            // When
            cartService.clearCart(userId);

            // Then
            assertThat(redisTemplate.hasKey(key)).isFalse();
        }
    }

    @Nested
    @DisplayName("Item Operations")
    class ItemOperations {

        @Test
        @DisplayName("should increment quantity when adding same product")
        void shouldIncrementQuantityForSameProduct() {
            // Given
            cartService.addItem(userId, testItem1); // quantity = 2

            // When - add same product with quantity 3
            CartItem sameProduct = CartItem.builder()
                    .productId(testItem1.getProductId())
                    .productName(testItem1.getProductName())
                    .productSku(testItem1.getProductSku())
                    .quantity(3)
                    .unitPrice(testItem1.getUnitPrice())
                    .build();
            Cart cart = cartService.addItem(userId, sameProduct);

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(5); // 2 + 3
        }

        @Test
        @DisplayName("should remove item when quantity set to zero")
        void shouldRemoveItemWhenQuantityZero() {
            // Given
            cartService.addItem(userId, testItem1);
            assertThat(cartService.getCart(userId).getItems()).hasSize(1);

            // When
            Cart cart = cartService.updateItemQuantity(userId, testItem1.getProductId(), 0);

            // Then
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should handle multiple different products")
        void shouldHandleMultipleProducts() {
            // Given
            cartService.addItem(userId, testItem1);
            cartService.addItem(userId, testItem2);

            // When
            Cart cart = cartService.getCart(userId);

            // Then
            assertThat(cart.getItems()).hasSize(2);
            assertThat(cart.getTotalItems()).isEqualTo(3); // 2 + 1
            assertThat(cart.getTotalAmount()).isEqualByComparingTo(new BigDecimal("250.00")); // 2*100 + 1*50
        }
    }

    @Nested
    @DisplayName("Cart Calculations")
    class CartCalculations {

        @Test
        @DisplayName("should calculate total amount correctly")
        void shouldCalculateTotalAmountCorrectly() {
            // Given
            CartItem item1 = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Item 1")
                    .productSku("SKU-1")
                    .quantity(3)
                    .unitPrice(new BigDecimal("99.99"))
                    .build();
            CartItem item2 = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Item 2")
                    .productSku("SKU-2")
                    .quantity(2)
                    .unitPrice(new BigDecimal("49.99"))
                    .build();

            // When
            cartService.addItem(userId, item1);
            Cart cart = cartService.addItem(userId, item2);

            // Then
            BigDecimal expected = new BigDecimal("399.95"); // 3*99.99 + 2*49.99
            assertThat(cart.getTotalAmount()).isEqualByComparingTo(expected);
        }

        @Test
        @DisplayName("should calculate total items correctly")
        void shouldCalculateTotalItemsCorrectly() {
            // Given
            CartItem item1 = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Item 1")
                    .productSku("SKU-1")
                    .quantity(5)
                    .unitPrice(new BigDecimal("10"))
                    .build();
            CartItem item2 = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Item 2")
                    .productSku("SKU-2")
                    .quantity(3)
                    .unitPrice(new BigDecimal("20"))
                    .build();

            // When
            cartService.addItem(userId, item1);
            Cart cart = cartService.addItem(userId, item2);

            // Then
            assertThat(cart.getTotalItems()).isEqualTo(8); // 5 + 3
        }
    }

    @Nested
    @DisplayName("Edge Cases")
    class EdgeCases {

        @Test
        @DisplayName("should return empty cart for new user")
        void shouldReturnEmptyCartForNewUser() {
            // Given
            UUID newUserId = UUID.randomUUID();

            // When
            Cart cart = cartService.getCart(newUserId);

            // Then
            assertThat(cart).isNotNull();
            assertThat(cart.getUserId()).isEqualTo(newUserId);
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should handle clearing empty cart")
        void shouldHandleClearingEmptyCart() {
            // Given
            UUID newUserId = UUID.randomUUID();

            // When - should not throw
            cartService.clearCart(newUserId);

            // Then
            Cart cart = cartService.getCart(newUserId);
            assertThat(cart.getItems()).isEmpty();
        }

        @Test
        @DisplayName("should handle removing non-existent item")
        void shouldHandleRemovingNonExistentItem() {
            // Given
            cartService.addItem(userId, testItem1);
            UUID nonExistentProductId = UUID.randomUUID();

            // When
            Cart cart = cartService.removeItem(userId, nonExistentProductId);

            // Then
            assertThat(cart.getItems()).hasSize(1); // Original item still there
        }

        @Test
        @DisplayName("should handle updating non-existent item")
        void shouldHandleUpdatingNonExistentItem() {
            // Given
            cartService.addItem(userId, testItem1);
            UUID nonExistentProductId = UUID.randomUUID();

            // When
            Cart cart = cartService.updateItemQuantity(userId, nonExistentProductId, 10);

            // Then
            assertThat(cart.getItems()).hasSize(1);
            assertThat(cart.getItems().get(0).getQuantity()).isEqualTo(2); // Unchanged
        }
    }

    @Nested
    @DisplayName("Concurrent Operations")
    @Disabled("Concurrent tests require additional setup - enable when needed")
    class ConcurrentOperations {

        @Test
        @DisplayName("should handle concurrent add operations")
        void shouldHandleConcurrentAdds() throws InterruptedException {
            // Given
            int threadCount = 10;
            Thread[] threads = new Thread[threadCount];

            // When - multiple threads adding items simultaneously
            for (int i = 0; i < threadCount; i++) {
                final int index = i;
                threads[i] = new Thread(() -> {
                    CartItem item = CartItem.builder()
                            .productId(UUID.randomUUID())
                            .productName("Product " + index)
                            .productSku("SKU-" + index)
                            .quantity(1)
                            .unitPrice(new BigDecimal("10"))
                            .build();
                    cartService.addItem(userId, item);
                });
                threads[i].start();
            }

            // Wait for all threads
            for (Thread thread : threads) {
                thread.join();
            }

            // Then
            await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
                Cart cart = cartService.getCart(userId);
                assertThat(cart.getItems()).hasSize(threadCount);
            });
        }
    }
}
