package com.ecommerce.order.mapper;

import com.ecommerce.order.model.dto.*;
import com.ecommerce.order.model.entity.*;
import org.mapstruct.*;

import java.util.List;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface OrderMapper {

    // Order mappings
    @Mapping(target = "shippingAddress", source = "shippingAddress")
    @Mapping(target = "billingAddress", source = "billingAddress")
    @Mapping(target = "items", source = "items")
    @Mapping(target = "statusHistory", source = "statusHistory")
    @Mapping(target = "orderNotes", source = "orderNotes")
    @Mapping(target = "paymentStatus", ignore = true) // computed in @AfterMapping
    OrderDto toDto(Order order);

    List<OrderDto> toDtoList(List<Order> orders);

    /** Derive paymentStatus from order status for frontend display */
    @AfterMapping
    default void computePaymentStatus(@MappingTarget OrderDto dto, Order order) {
        if (order.getStatus() == null) {
            dto.setPaymentStatus("PENDING");
            return;
        }
        dto.setPaymentStatus(switch (order.getStatus()) {
            case PAID, INVENTORY_RESERVED, PROCESSING, SHIPPED, DELIVERED, COMPLETED -> "COMPLETED";
            case CANCELLED -> "CANCELLED";
            case FAILED -> "FAILED";
            default -> "PENDING";
        });
    }

    // OrderItem mappings
    OrderItemDto toDto(OrderItem item);

    List<OrderItemDto> toItemDtoList(List<OrderItem> items);

    // Address mappings
    AddressDto toDto(ShippingAddress address);

    ShippingAddress toEntity(AddressDto dto);

    // OrderStatusHistory mappings
    OrderStatusHistoryDto toDto(OrderStatusHistory history);

    List<OrderStatusHistoryDto> toHistoryDtoList(List<OrderStatusHistory> history);

    // Create mappings - use setters instead of builder (BaseEntity fields not in builder)
    @BeanMapping(builder = @Builder(disableBuilder = true))
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "order", ignore = true)
    @Mapping(target = "subtotal", ignore = true)
    @Mapping(target = "reservationId", ignore = true)
    @Mapping(target = "discountAmount", constant = "0")
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    OrderItem toEntity(CreateOrderItemRequest request);

    // OrderNote mappings (used by MapStruct auto-mapping Order.orderNotes -> OrderDto.orderNotes)
    @Mapping(target = "orderId", source = "order.id")
    OrderNoteDto toDto(OrderNote note);

}
