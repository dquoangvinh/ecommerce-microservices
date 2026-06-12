package com.ecommerce.cart.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit tests for CartItem model.
 */
@DisplayName("CartItem Unit Tests")
class CartItemTest {

    @Nested
    @DisplayName("getSubtotal()")
    class GetSubtotal {

        @Test
        @DisplayName("should calculate subtotal correctly for single item")
        void shouldCalculateSubtotalForSingleItem() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(1)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            // When
            BigDecimal subtotal = item.getSubtotal();

            // Then
            assertThat(subtotal).isEqualByComparingTo(new BigDecimal("100.00"));
        }

        @Test
        @DisplayName("should calculate subtotal correctly for multiple items")
        void shouldCalculateSubtotalForMultipleItems() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(3)
                    .unitPrice(new BigDecimal("99.99"))
                    .build();

            // When
            BigDecimal subtotal = item.getSubtotal();

            // Then
            assertThat(subtotal).isEqualByComparingTo(new BigDecimal("299.97"));
        }

        @Test
        @DisplayName("should handle large quantities")
        void shouldHandleLargeQuantities() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(1000)
                    .unitPrice(new BigDecimal("50.00"))
                    .build();

            // When
            BigDecimal subtotal = item.getSubtotal();

            // Then
            assertThat(subtotal).isEqualByComparingTo(new BigDecimal("50000.00"));
        }

        @Test
        @DisplayName("should handle decimal unit prices with precision")
        void shouldHandleDecimalUnitPrices() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(7)
                    .unitPrice(new BigDecimal("15.99"))
                    .build();

            // When
            BigDecimal subtotal = item.getSubtotal();

            // Then
            assertThat(subtotal).isEqualByComparingTo(new BigDecimal("111.93"));
        }

        @Test
        @DisplayName("should return zero for zero quantity")
        void shouldReturnZeroForZeroQuantity() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(0)
                    .unitPrice(new BigDecimal("100.00"))
                    .build();

            // When
            BigDecimal subtotal = item.getSubtotal();

            // Then
            assertThat(subtotal).isEqualByComparingTo(BigDecimal.ZERO);
        }

        @Test
        @DisplayName("should throw NullPointerException for null unitPrice")
        void shouldThrowForNullUnitPrice() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test Product")
                    .productSku("SKU-001")
                    .quantity(1)
                    .unitPrice(null)
                    .build();

            // When/Then
            assertThatThrownBy(item::getSubtotal)
                    .isInstanceOf(NullPointerException.class);
        }
    }

    @Nested
    @DisplayName("Builder")
    class Builder {

        @Test
        @DisplayName("should create CartItem with all fields")
        void shouldCreateCartItemWithAllFields() {
            // Given
            UUID productId = UUID.randomUUID();
            String productName = "Test Product";
            String productSku = "SKU-001";
            String productImageUrl = "https://example.com/image.jpg";
            Integer quantity = 5;
            BigDecimal unitPrice = new BigDecimal("29.99");

            // When
            CartItem item = CartItem.builder()
                    .productId(productId)
                    .productName(productName)
                    .productSku(productSku)
                    .productImageUrl(productImageUrl)
                    .quantity(quantity)
                    .unitPrice(unitPrice)
                    .build();

            // Then
            assertThat(item.getProductId()).isEqualTo(productId);
            assertThat(item.getProductName()).isEqualTo(productName);
            assertThat(item.getProductSku()).isEqualTo(productSku);
            assertThat(item.getProductImageUrl()).isEqualTo(productImageUrl);
            assertThat(item.getQuantity()).isEqualTo(quantity);
            assertThat(item.getUnitPrice()).isEqualByComparingTo(unitPrice);
        }

        @Test
        @DisplayName("should allow null optional fields")
        void shouldAllowNullOptionalFields() {
            // When
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test")
                    .productSku("SKU")
                    .productImageUrl(null)
                    .quantity(1)
                    .unitPrice(new BigDecimal("10"))
                    .build();

            // Then
            assertThat(item.getProductImageUrl()).isNull();
        }
    }

    @Nested
    @DisplayName("Setters")
    class Setters {

        @Test
        @DisplayName("should update quantity via setter")
        void shouldUpdateQuantity() {
            // Given
            CartItem item = CartItem.builder()
                    .productId(UUID.randomUUID())
                    .productName("Test")
                    .productSku("SKU")
                    .quantity(1)
                    .unitPrice(new BigDecimal("10"))
                    .build();

            // When
            item.setQuantity(5);

            // Then
            assertThat(item.getQuantity()).isEqualTo(5);
            assertThat(item.getSubtotal()).isEqualByComparingTo(new BigDecimal("50"));
        }
    }
}
