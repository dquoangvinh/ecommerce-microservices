package com.ecommerce.order.controller.v1;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.config.TestSecurityConfig;
import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.Order;
import com.ecommerce.order.saga.OrderSagaOrchestrator;
import com.ecommerce.order.saga.OrderSagaState;
import com.ecommerce.order.service.OrderService;
import com.ecommerce.order.event.consumer.SagaEventConsumer;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for OrderController.
 * Uses @SpringBootTest with test profile to load full application context
 * with H2 database and mocked security.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestSecurityConfig.class)
@DisplayName("OrderController API Tests")
class OrderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private ObjectMapper objectMapper;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private OrderSagaOrchestrator orderSagaOrchestrator;

    @MockitoBean
    private SagaEventConsumer sagaEventConsumer;

    // Test fixtures
    private UUID orderId;
    private UUID userId;
    private String orderNumber;
    private OrderDto testOrderDto;
    private CreateOrderRequest createOrderRequest;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        objectMapper.findAndRegisterModules();

        orderId = UUID.randomUUID();
        userId = UUID.randomUUID();
        orderNumber = "ORD-20251230-123456";

        // Setup order DTO
        testOrderDto = OrderDto.builder()
                .id(orderId)
                .orderNumber(orderNumber)
                .userId(userId)
                .status(Order.OrderStatus.PENDING)
                .subtotal(new BigDecimal("200000"))
                .totalAmount(new BigDecimal("200000"))
                .currency("VND")
                .build();

        // Setup create order request
        AddressDto shippingAddress = AddressDto.builder()
                .fullName("Test User")
                .phone("0123456789")
                .addressLine1("123 Test Street")
                .city("Ho Chi Minh")
                .country("Vietnam")
                .build();

        CreateOrderItemRequest itemRequest = CreateOrderItemRequest.builder()
                .productId(UUID.randomUUID())
                .quantity(2)
                .productName("Test Product")
                .productSku("SKU-001")
                .unitPrice(new BigDecimal("100000"))
                .build();

        createOrderRequest = CreateOrderRequest.builder()
                .items(List.of(itemRequest))
                .shippingAddress(shippingAddress)
                .paymentMethod("CREDIT_CARD")
                .build();
    }

    @Nested
    @DisplayName("POST /api/v1/orders - Create Order")
    class CreateOrderTests {

        @Test
        @DisplayName("Should create order successfully when authenticated")
        @WithMockUser(username = "user-id")
        void createOrder_Success() throws Exception {
            // Arrange
            when(orderService.createOrder(any(UUID.class), any(CreateOrderRequest.class)))
                    .thenReturn(testOrderDto);

            // Act & Assert
            mockMvc.perform(post("/api/v1/orders")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(createOrderRequest)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.orderNumber").value(orderNumber))
                    .andExpect(jsonPath("$.message").value("Order created successfully"));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void createOrder_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(post("/api/v1/orders")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(createOrderRequest)))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Should return 400 when request body is invalid - empty items")
        @WithMockUser
        void createOrder_InvalidRequest_EmptyItems() throws Exception {
            // Arrange
            CreateOrderRequest invalidRequest = CreateOrderRequest.builder()
                    .items(List.of())
                    .shippingAddress(createOrderRequest.getShippingAddress())
                    .paymentMethod("CREDIT_CARD")
                    .build();

            // Act & Assert
            mockMvc.perform(post("/api/v1/orders")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(invalidRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("Should return 400 when shipping address is null")
        @WithMockUser
        void createOrder_InvalidRequest_NullAddress() throws Exception {
            // Arrange
            CreateOrderRequest invalidRequest = CreateOrderRequest.builder()
                    .items(createOrderRequest.getItems())
                    .shippingAddress(null)
                    .paymentMethod("CREDIT_CARD")
                    .build();

            // Act & Assert
            mockMvc.perform(post("/api/v1/orders")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString())))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(invalidRequest)))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/{orderId} - Get Order By ID")
    class GetOrderByIdTests {

        @Test
        @DisplayName("Should return order when found")
        @WithMockUser
        void getOrderById_Success() throws Exception {
            // Arrange
            when(orderService.getOrderById(orderId)).thenReturn(testOrderDto);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/{orderId}", orderId)
                            .with(jwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.id").value(orderId.toString()))
                    .andExpect(jsonPath("$.data.orderNumber").value(orderNumber));
        }

        @Test
        @DisplayName("Should return 404 when order not found")
        @WithMockUser
        void getOrderById_NotFound() throws Exception {
            // Arrange
            when(orderService.getOrderById(orderId))
                    .thenThrow(new ResourceNotFoundException("Order", "id", orderId));

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/{orderId}", orderId)
                            .with(jwt()))
                    .andExpect(status().isNotFound());
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void getOrderById_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/{orderId}", orderId))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/number/{orderNumber} - Get Order By Number")
    class GetOrderByNumberTests {

        @Test
        @DisplayName("Should return order when found by order number")
        @WithMockUser
        void getOrderByNumber_Success() throws Exception {
            // Arrange
            when(orderService.getOrderByNumber(orderNumber)).thenReturn(testOrderDto);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/number/{orderNumber}", orderNumber)
                            .with(jwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.orderNumber").value(orderNumber));
        }

        @Test
        @DisplayName("Should return 404 when order number not found")
        @WithMockUser
        void getOrderByNumber_NotFound() throws Exception {
            // Arrange
            when(orderService.getOrderByNumber(orderNumber))
                    .thenThrow(new ResourceNotFoundException("Order", "orderNumber", orderNumber));

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/number/{orderNumber}", orderNumber)
                            .with(jwt()))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/my-orders - Get My Orders")
    class GetMyOrdersTests {

        @Test
        @DisplayName("Should return paginated orders for authenticated user")
        @WithMockUser
        void getMyOrders_Success() throws Exception {
            // Arrange
            List<OrderDto> orders = List.of(testOrderDto);
            Page<OrderDto> orderPage = new PageImpl<>(orders, PageRequest.of(0, 10), 1);
            when(orderService.getUserOrders(any(UUID.class), any())).thenReturn(orderPage);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-orders")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content", hasSize(1)))
                    .andExpect(jsonPath("$.data.content[0].orderNumber").value(orderNumber));
        }

        @Test
        @DisplayName("Should return empty page when user has no orders")
        @WithMockUser
        void getMyOrders_Empty() throws Exception {
            // Arrange
            Page<OrderDto> emptyPage = Page.empty(PageRequest.of(0, 10));
            when(orderService.getUserOrders(any(UUID.class), any())).thenReturn(emptyPage);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-orders")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content", hasSize(0)));
        }

        @Test
        @DisplayName("Should support pagination parameters")
        @WithMockUser
        void getMyOrders_WithPagination() throws Exception {
            // Arrange
            Page<OrderDto> orderPage = new PageImpl<>(List.of(), PageRequest.of(2, 5), 20);
            when(orderService.getUserOrders(any(UUID.class), any())).thenReturn(orderPage);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-orders")
                            .param("page", "2")
                            .param("size", "5")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/my-orders/status/{status} - Get My Orders By Status")
    class GetMyOrdersByStatusTests {

        @Test
        @DisplayName("Should return orders filtered by status")
        @WithMockUser
        void getMyOrdersByStatus_Success() throws Exception {
            // Arrange
            testOrderDto.setStatus(Order.OrderStatus.PENDING);
            List<OrderDto> orders = List.of(testOrderDto);
            Page<OrderDto> orderPage = new PageImpl<>(orders, PageRequest.of(0, 10), 1);
            when(orderService.getUserOrdersByStatus(any(UUID.class), eq(Order.OrderStatus.PENDING), any()))
                    .thenReturn(orderPage);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-orders/status/{status}", "PENDING")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content[0].status").value("PENDING"));
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/status/{status} - Admin Get Orders By Status")
    class AdminGetOrdersByStatusTests {

        @Test
        @DisplayName("Should return orders when user has ADMIN role")
        void getOrdersByStatus_Admin_Success() throws Exception {
            // Arrange
            Page<OrderDto> orderPage = new PageImpl<>(List.of(testOrderDto), PageRequest.of(0, 20), 1);
            when(orderService.getOrdersByStatus(eq(Order.OrderStatus.PENDING), any()))
                    .thenReturn(orderPage);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/status/{status}", "PENDING")
                            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true));
        }

        @Test
        @DisplayName("Should return 403 when user is not ADMIN")
        @WithMockUser(roles = "USER")
        void getOrdersByStatus_User_Forbidden() throws Exception {
            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/status/{status}", "PENDING")
                            .with(jwt()))
                    .andExpect(status().isForbidden());
        }
    }

    @Nested
    @DisplayName("POST /api/v1/orders/{orderId}/cancel - Cancel Order")
    class CancelOrderTests {

        @Test
        @DisplayName("Should cancel order successfully")
        @WithMockUser
        void cancelOrder_Success() throws Exception {
            // Arrange
            testOrderDto.setStatus(Order.OrderStatus.CANCELLED);
            when(orderService.cancelOrder(eq(orderId), anyString())).thenReturn(testOrderDto);

            // Act & Assert
            mockMvc.perform(post("/api/v1/orders/{orderId}/cancel", orderId)
                            .with(jwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.message").value("Order cancelled successfully"));
        }

        @Test
        @DisplayName("Should cancel order with custom reason")
        @WithMockUser
        void cancelOrder_WithCustomReason() throws Exception {
            // Arrange
            String customReason = "Changed my mind";
            testOrderDto.setStatus(Order.OrderStatus.CANCELLED);
            when(orderService.cancelOrder(orderId, customReason)).thenReturn(testOrderDto);

            // Act & Assert
            mockMvc.perform(post("/api/v1/orders/{orderId}/cancel", orderId)
                            .param("reason", customReason)
                            .with(jwt()))
                    .andExpect(status().isOk());

            verify(orderService).cancelOrder(orderId, customReason);
        }

        @Test
        @DisplayName("Should return 400 when order cannot be cancelled")
        @WithMockUser
        void cancelOrder_CannotCancel() throws Exception {
            // Arrange
            when(orderService.cancelOrder(eq(orderId), anyString()))
                    .thenThrow(new BusinessException("Order cannot be cancelled in status: SHIPPED"));

            // Act & Assert
            mockMvc.perform(post("/api/v1/orders/{orderId}/cancel", orderId)
                            .with(jwt()))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("PATCH /api/v1/orders/{orderId}/status - Update Order Status")
    class UpdateOrderStatusTests {

        @Test
        @DisplayName("Should update order status when user is ADMIN")
        void updateOrderStatus_Admin_Success() throws Exception {
            // Arrange
            testOrderDto.setStatus(Order.OrderStatus.SHIPPED);
            when(orderService.updateOrderStatus(eq(orderId), eq(Order.OrderStatus.SHIPPED), anyString()))
                    .thenReturn(testOrderDto);

            // Act & Assert
            mockMvc.perform(patch("/api/v1/orders/{orderId}/status", orderId)
                            .param("status", "SHIPPED")
                            .param("comment", "Shipped via express")
                            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.status").value("SHIPPED"));
        }

        @Test
        @DisplayName("Should return 403 when user is not ADMIN")
        @WithMockUser(roles = "USER")
        void updateOrderStatus_User_Forbidden() throws Exception {
            // Act & Assert
            mockMvc.perform(patch("/api/v1/orders/{orderId}/status", orderId)
                            .param("status", "SHIPPED")
                            .with(jwt()))
                    .andExpect(status().isForbidden());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/{orderId}/saga-state - Get Saga State")
    class GetSagaStateTests {

        @Test
        @DisplayName("Should return saga state when user is ADMIN")
        void getSagaState_Admin_Success() throws Exception {
            // Arrange
            OrderSagaState sagaState = OrderSagaState.builder()
                    .orderId(orderId)
                    .orderNumber(orderNumber)
                    .status(OrderSagaState.SagaStatus.IN_PROGRESS)
                    .currentStep(OrderSagaState.SagaStep.PAYMENT_PROCESSING)
                    .inventoryReserved(true)
                    .paymentProcessed(false)
                    .build();

            when(orderService.getSagaState(orderId)).thenReturn(sagaState);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/{orderId}/saga-state", orderId)
                            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.orderId").value(orderId.toString()))
                    .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));
        }

        @Test
        @DisplayName("Should return 403 when user is not ADMIN")
        @WithMockUser(roles = "USER")
        void getSagaState_User_Forbidden() throws Exception {
            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/{orderId}/saga-state", orderId)
                            .with(jwt()))
                    .andExpect(status().isForbidden());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/orders/my-stats - Get My Order Stats")
    class GetMyStatsTests {

        @Test
        @DisplayName("Should return order stats for authenticated user")
        @WithMockUser
        void getMyStats_Success() throws Exception {
            // Arrange
            when(orderService.getCompletedOrderCount(any(UUID.class))).thenReturn(5L);
            when(orderService.getTotalSpent(any(UUID.class))).thenReturn(new BigDecimal("1500000"));

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-stats")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.completedOrders").value(5))
                    .andExpect(jsonPath("$.data.totalSpent").value(1500000));
        }

        @Test
        @DisplayName("Should return zero stats for new user")
        @WithMockUser
        void getMyStats_NewUser() throws Exception {
            // Arrange
            when(orderService.getCompletedOrderCount(any(UUID.class))).thenReturn(0L);
            when(orderService.getTotalSpent(any(UUID.class))).thenReturn(BigDecimal.ZERO);

            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-stats")
                            .with(jwt().jwt(jwt -> jwt.subject(userId.toString()))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.completedOrders").value(0))
                    .andExpect(jsonPath("$.data.totalSpent").value(0));
        }

        @Test
        @DisplayName("Should return 401 when not authenticated")
        void getMyStats_Unauthorized() throws Exception {
            // Act & Assert
            mockMvc.perform(get("/api/v1/orders/my-stats"))
                    .andExpect(status().isUnauthorized());
        }
    }
}
