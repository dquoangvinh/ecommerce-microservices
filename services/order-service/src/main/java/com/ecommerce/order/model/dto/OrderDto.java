package com.ecommerce.order.model.dto;

import com.ecommerce.order.model.entity.Order;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderDto {

    private UUID id;
    private String orderNumber;
    private UUID userId;
    private Order.OrderStatus status;
    private BigDecimal subtotal;

    @JsonProperty("discount")
    private BigDecimal discountAmount;

    @JsonProperty("shippingCost")
    private BigDecimal shippingAmount;

    @JsonProperty("tax")
    private BigDecimal taxAmount;

    @JsonProperty("total")
    private BigDecimal totalAmount;

    private String currency;
    private String notes;
    private AddressDto shippingAddress;
    private AddressDto billingAddress;
    private String paymentMethod;
    private UUID paymentId;

    /** Derived from order status — maps to frontend PaymentStatus type */
    private String paymentStatus;

    private Instant paidAt;
    private Instant shippedAt;
    private Instant deliveredAt;
    private Instant cancelledAt;
    private String cancellationReason;

    private List<OrderItemDto> items;
    private List<OrderStatusHistoryDto> statusHistory;
    private List<OrderNoteDto> orderNotes;
    private Instant createdAt;
    private Instant updatedAt;

}
