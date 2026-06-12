package com.ecommerce.event.base;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

@NoArgsConstructor(access = AccessLevel.PRIVATE)
public final class EventTopics {

    // User Events
    public static final String USER_CREATED = "user.created";
    public static final String USER_UPDATED = "user.updated";
    public static final String USER_DELETED = "user.deleted";
    public static final String USER_PASSWORD_RESET = "user.password-reset";

    // Product Events
    public static final String PRODUCT_CREATED = "product.created";
    public static final String PRODUCT_UPDATED = "product.updated";
    public static final String PRODUCT_DELETED = "product.deleted";
    public static final String PRODUCT_INDEXED = "product.indexed";

    // Inventory Events
    public static final String INVENTORY_RESERVE_REQUEST = "inventory.reserve.request";
    public static final String INVENTORY_RESERVED = "inventory.reserved";
    public static final String INVENTORY_RESERVED_RESPONSE = "inventory.reserved.response";
    public static final String INVENTORY_RELEASE_REQUEST = "inventory.release.request";
    public static final String INVENTORY_RELEASED = "inventory.released";
    public static final String INVENTORY_RELEASED_RESPONSE = "inventory.released.response";
    public static final String INVENTORY_CONFIRM_REQUEST = "inventory.confirm.request";
    public static final String INVENTORY_UPDATED = "inventory.updated";
    public static final String INVENTORY_LOW_STOCK = "inventory.low-stock";

    // Order Events
    public static final String ORDER_CREATED = "order.created";
    public static final String ORDER_CONFIRMED = "order.confirmed";
    public static final String ORDER_CANCELLED = "order.cancelled";
    public static final String ORDER_COMPLETED = "order.completed";
    public static final String ORDER_SHIPPED = "order.shipped";
    public static final String ORDER_DELIVERED = "order.delivered";

    // Payment Events
    public static final String PAYMENT_PROCESS_REQUEST = "payment.process.request";
    public static final String PAYMENT_INITIATED = "payment.initiated";
    public static final String PAYMENT_PROCESSED = "payment.processed";
    public static final String PAYMENT_PROCESSED_RESPONSE = "payment.processed.response";
    public static final String PAYMENT_FAILED = "payment.failed";
    public static final String PAYMENT_REFUND_REQUEST = "payment.refund.request";
    public static final String PAYMENT_REFUND_RESPONSE = "payment.refund.response";

    // Cart Events
    public static final String CART_UPDATED = "cart.updated";
    public static final String CART_CHECKED_OUT = "cart.checked-out";
    public static final String CART_ABANDONED = "cart.abandoned";

}
