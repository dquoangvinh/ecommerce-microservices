package com.ecommerce.order.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.order.model.dto.CreateOrderRequest;
import com.ecommerce.order.model.dto.OrderDto;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.service.OrderService;
import com.ecommerce.security.util.AuthenticationUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<OrderDto>> createOrder(
            Authentication auth,
            @Valid @RequestBody CreateOrderRequest request) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        OrderDto order = orderService.createOrder(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(order, "Order created successfully"));
    }

    @GetMapping("/{orderId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<OrderDto>> getOrderById(
            Authentication auth,
            @PathVariable UUID orderId) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        OrderDto order = orderService.getOrderById(userId, orderId);
        return ResponseEntity.ok(ApiResponse.success(order));
    }

    @GetMapping("/number/{orderNumber}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<OrderDto>> getOrderByNumber(
            Authentication auth,
            @PathVariable String orderNumber) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        OrderDto order = orderService.getOrderByNumber(userId, orderNumber);
        return ResponseEntity.ok(ApiResponse.success(order));
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Page<OrderDto>>> getCurrentUserOrders(
            Authentication auth,
            @PageableDefault(size = 10) Pageable pageable) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        Page<OrderDto> orders = orderService.getUserOrders(userId, pageable);
        return ResponseEntity.ok(ApiResponse.success(orders));
    }

    @PostMapping("/{orderId}/cancel")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<OrderDto>> cancelOrder(
            Authentication auth,
            @PathVariable UUID orderId,
            @RequestParam(defaultValue = "Customer requested cancellation") String reason) {
        UUID userId = AuthenticationUtils.extractUserId(auth);
        OrderDto order = orderService.cancelOrder(userId, orderId, reason);
        return ResponseEntity.ok(ApiResponse.success(order, "Order cancelled successfully"));
    }

    @PatchMapping("/{orderId}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<OrderDto>> updateOrderStatus(
            @PathVariable UUID orderId,
            @RequestParam Order.OrderStatus status,
            @RequestParam(defaultValue = "") String comment) {
        OrderDto order = orderService.updateOrderStatus(orderId, status, comment);
        return ResponseEntity.ok(ApiResponse.success(order, "Order status updated"));
    }

}
