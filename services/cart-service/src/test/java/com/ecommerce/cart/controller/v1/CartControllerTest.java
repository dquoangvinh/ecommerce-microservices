package com.ecommerce.cart.controller.v1;

import com.ecommerce.cart.config.TestSecurityConfig;
import com.ecommerce.cart.model.Cart;
import com.ecommerce.cart.model.CartItem;
import com.ecommerce.cart.service.CartService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for CartController.
 * Uses @SpringBootTest with test profile to load full application context
 * with mocked Redis and security.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestSecurityConfig.class)
@DisplayName("CartController API Tests")
class CartControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private ObjectMapper objectMapper;

    @MockitoBean
    private CartService cartService;

    // Test fixtures
    private UUID userId;
    private UUID productId;
    private Cart testCart;
    private CartItem testItem;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        objectMapper.findAndRegisterModules();

        userId = UUID.randomUUID();
        productId = UUID.randomUUID();

        testItem = CartItem.builder()
                .productId(productId)
                .productName("Test Product")
                .productSku("SKU-001")
                .productImageUrl("https://example.com/image.jpg")
                .quantity(2)
                .unitPrice(new BigDecimal("100.00"))
                .build();

        testCart = Cart.builder().userId(userId).build();
        testCart.addItem(testItem);
    }

    @Nested
    @DisplayName("GET /api/v1/cart - Get Cart")
    class GetCartTests {

        @Test
        @DisplayName("Should return cart successfully when authenticated")
        @WithMockUser
        void getCart_Success() throws Exception {
            // Arrange
            when(cartService.getCart(any(UUID.class))).thenReturn(testCart);

            // Act & Assert
            mockMvc.perform(get("/api/v1/cart")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.userId").value(userId.toString()))
                    .andExpect(jsonPath("$.data.items", hasSize(1)))
                    .andExpect(jsonPath("$.data.items[0].productName").value("Test Product"));
        }

        @Test
        @DisplayName("Should return empty cart when no items")
        @WithMockUser
        void getCart_Empty() throws Exception {
            // Arrange
            Cart emptyCart = Cart.builder().userId(userId).build();
            when(cartService.getCart(any(UUID.class))).thenReturn(emptyCart);

            // Act & Assert
            mockMvc.perform(get("/api/v1/cart")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.items", hasSize(0)));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void getCart_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(get("/api/v1/cart"))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Should use user ID from JWT token")
        @WithMockUser
        void getCart_UsesJwtSubject() throws Exception {
            // Arrange
            when(cartService.getCart(userId)).thenReturn(testCart);

            // Act
            mockMvc.perform(get("/api/v1/cart")
                    .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))));

            // Assert
            verify(cartService).getCart(userId);
        }
    }

    @Nested
    @DisplayName("POST /api/v1/cart/items - Add Item")
    class AddItemTests {

        @Test
        @DisplayName("Should add item successfully when authenticated")
        @WithMockUser
        void addItem_Success() throws Exception {
            // Arrange
            when(cartService.addItem(any(UUID.class), any(CartItem.class))).thenReturn(testCart);

            // Act & Assert
            mockMvc.perform(post("/api/v1/cart/items")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(testItem)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.message").value("Item added to cart"));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void addItem_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(post("/api/v1/cart/items")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(testItem)))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Should call service with correct parameters")
        @WithMockUser
        void addItem_CallsServiceCorrectly() throws Exception {
            // Arrange
            when(cartService.addItem(any(UUID.class), any(CartItem.class))).thenReturn(testCart);

            // Act
            mockMvc.perform(post("/api/v1/cart/items")
                    .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(testItem)));

            // Assert
            verify(cartService).addItem(eq(userId), any(CartItem.class));
        }

        @Test
        @DisplayName("Should return 400 when quantity is zero")
        @WithMockUser
        void addItem_InvalidQuantity_Zero() throws Exception {
            // Arrange - item with invalid quantity
            CartItem invalidItem = CartItem.builder()
                    .productId(productId)
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(0) // Invalid: must be at least 1
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            // Act & Assert
            mockMvc.perform(post("/api/v1/cart/items")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(invalidItem)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("Should return 400 when quantity is negative")
        @WithMockUser
        void addItem_InvalidQuantity_Negative() throws Exception {
            // Arrange - item with negative quantity
            CartItem invalidItem = CartItem.builder()
                    .productId(productId)
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(-5) // Invalid: must be at least 1
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            // Act & Assert
            mockMvc.perform(post("/api/v1/cart/items")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(invalidItem)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("Should return 400 when productId is null")
        @WithMockUser
        void addItem_MissingProductId() throws Exception {
            // Arrange - item without productId
            CartItem invalidItem = CartItem.builder()
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(1)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            // Act & Assert
            mockMvc.perform(post("/api/v1/cart/items")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(invalidItem)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("Should return 400 when unitPrice is zero")
        @WithMockUser
        void addItem_InvalidUnitPrice_Zero() throws Exception {
            // Arrange - item with zero price
            CartItem invalidItem = CartItem.builder()
                    .productId(productId)
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(1)
                    .unitPrice(BigDecimal.ZERO) // Invalid: must be at least 0.01
                    .build();

            // Act & Assert
            mockMvc.perform(post("/api/v1/cart/items")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(invalidItem)))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("PUT /api/v1/cart/items/{productId} - Update Item Quantity")
    class UpdateItemQuantityTests {

        @Test
        @DisplayName("Should update quantity successfully")
        @WithMockUser
        void updateQuantity_Success() throws Exception {
            // Arrange
            when(cartService.updateItemQuantity(any(UUID.class), any(UUID.class), eq(5))).thenReturn(testCart);

            // Act & Assert
            mockMvc.perform(put("/api/v1/cart/items/{productId}", productId)
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .param("quantity", "5"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.message").value("Cart updated"));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void updateQuantity_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(put("/api/v1/cart/items/{productId}", productId)
                            .param("quantity", "5"))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Should allow setting quantity to zero (remove item)")
        @WithMockUser
        void updateQuantity_SetToZero() throws Exception {
            // Arrange
            Cart emptyCart = Cart.builder().userId(userId).build();
            when(cartService.updateItemQuantity(any(UUID.class), any(UUID.class), eq(0))).thenReturn(emptyCart);

            // Act & Assert
            mockMvc.perform(put("/api/v1/cart/items/{productId}", productId)
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .param("quantity", "0"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.items", hasSize(0)));
        }

        @Test
        @DisplayName("Should call service with correct parameters")
        @WithMockUser
        void updateQuantity_CallsServiceCorrectly() throws Exception {
            // Arrange
            when(cartService.updateItemQuantity(any(UUID.class), any(UUID.class), anyInt())).thenReturn(testCart);

            // Act
            mockMvc.perform(put("/api/v1/cart/items/{productId}", productId)
                    .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                    .param("quantity", "10"));

            // Assert
            verify(cartService).updateItemQuantity(userId, productId, 10);
        }
    }

    @Nested
    @DisplayName("DELETE /api/v1/cart/items/{productId} - Remove Item")
    class RemoveItemTests {

        @Test
        @DisplayName("Should remove item successfully")
        @WithMockUser
        void removeItem_Success() throws Exception {
            // Arrange
            Cart emptyCart = Cart.builder().userId(userId).build();
            when(cartService.removeItem(any(UUID.class), any(UUID.class))).thenReturn(emptyCart);

            // Act & Assert
            mockMvc.perform(delete("/api/v1/cart/items/{productId}", productId)
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.message").value("Item removed from cart"));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void removeItem_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(delete("/api/v1/cart/items/{productId}", productId))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Should call service with correct parameters")
        @WithMockUser
        void removeItem_CallsServiceCorrectly() throws Exception {
            // Arrange
            when(cartService.removeItem(any(UUID.class), any(UUID.class))).thenReturn(testCart);

            // Act
            mockMvc.perform(delete("/api/v1/cart/items/{productId}", productId)
                    .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))));

            // Assert
            verify(cartService).removeItem(userId, productId);
        }
    }

    @Nested
    @DisplayName("DELETE /api/v1/cart - Clear Cart")
    class ClearCartTests {

        @Test
        @DisplayName("Should clear cart successfully")
        @WithMockUser
        void clearCart_Success() throws Exception {
            // Arrange
            doNothing().when(cartService).clearCart(any(UUID.class));

            // Act & Assert
            mockMvc.perform(delete("/api/v1/cart")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.message").value("Cart cleared"));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void clearCart_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(delete("/api/v1/cart"))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Should call service with correct userId")
        @WithMockUser
        void clearCart_CallsServiceCorrectly() throws Exception {
            // Arrange
            doNothing().when(cartService).clearCart(any(UUID.class));

            // Act
            mockMvc.perform(delete("/api/v1/cart")
                    .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))));

            // Assert
            verify(cartService).clearCart(userId);
        }
    }

    @Nested
    @DisplayName("Authentication Validation")
    class AuthenticationTests {

        @Test
        @DisplayName("Should extract userId from JWT subject claim")
        @WithMockUser
        void shouldExtractUserIdFromJwt() throws Exception {
            // Arrange
            UUID specificUserId = UUID.fromString("11111111-1111-1111-1111-111111111111");
            when(cartService.getCart(specificUserId)).thenReturn(Cart.builder().userId(specificUserId).build());

            // Act
            mockMvc.perform(get("/api/v1/cart")
                    .with(jwt().jwt(jwt -> jwt.subject(specificUserId.toString()))));

            // Assert
            verify(cartService).getCart(specificUserId);
        }

        @Test
        @DisplayName("All endpoints should require authentication")
        void allEndpointsRequireAuth() throws Exception {
            // GET /api/v1/cart
            mockMvc.perform(get("/api/v1/cart"))
                    .andExpect(status().isUnauthorized());

            // POST /api/v1/cart/items
            mockMvc.perform(post("/api/v1/cart/items")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isUnauthorized());

            // PUT /api/v1/cart/items/{productId}
            mockMvc.perform(put("/api/v1/cart/items/{productId}", UUID.randomUUID())
                            .param("quantity", "1"))
                    .andExpect(status().isUnauthorized());

            // DELETE /api/v1/cart/items/{productId}
            mockMvc.perform(delete("/api/v1/cart/items/{productId}", UUID.randomUUID()))
                    .andExpect(status().isUnauthorized());

            // DELETE /api/v1/cart
            mockMvc.perform(delete("/api/v1/cart"))
                    .andExpect(status().isUnauthorized());
        }
    }
}
