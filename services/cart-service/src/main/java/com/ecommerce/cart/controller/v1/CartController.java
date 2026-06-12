package com.ecommerce.cart.controller.v1;

import com.ecommerce.cart.model.Cart;
import com.ecommerce.cart.model.dto.AddToCartRequest;
import com.ecommerce.cart.model.dto.UpdateCartItemRequest;
import com.ecommerce.cart.service.CartService;
import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.security.util.AuthenticationUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/cart")
@RequiredArgsConstructor
public class CartController {
    private final CartService cartService;

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Cart>> getCart(Authentication auth) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        Cart cart = cartService.getCart(userId);
        return ResponseEntity.ok(ApiResponse.success(cart));
    }

    @PostMapping("/items")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Cart>> addItem(Authentication auth, @Valid @RequestBody AddToCartRequest request) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        Cart cart = cartService.addItem(userId, request);
        return ResponseEntity.ok(ApiResponse.success(cart, "Item added to cart"));
    }

    @PutMapping("/items/{productId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Cart>> updateItemQuantity(Authentication auth, @PathVariable UUID productId, @Valid @RequestBody UpdateCartItemRequest request) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        Cart cart = cartService.updateItemQuantity(userId, productId, request.getQuantity());
        return ResponseEntity.ok(ApiResponse.success(cart, "Cart updated"));
    }

    @DeleteMapping("/items/{productId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Cart>> removeItem(Authentication auth, @PathVariable UUID productId) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        Cart cart = cartService.removeItem(userId, productId);
        return ResponseEntity.ok(ApiResponse.success(cart, "Item removed from cart"));
    }

    @DeleteMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> clearCart(Authentication auth) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        cartService.clearCart(userId);
        return ResponseEntity.ok(ApiResponse.success(null, "Cart cleared"));
    }
}
