/**
 * Unit tests for Checkout Price/Tax Calculation Logic
 *
 * Tests comprehensive checkout calculation scenarios including:
 * - Subtotal calculation with multiple items
 * - Tax calculation (8% rate)
 * - Tax precision with various amounts
 * - Shipping cost addition
 * - Discount application
 * - Edge cases (discount > subtotal, zero values, large amounts)
 * - Rounding behavior for currency
 * - Financial precision (no floating-point errors)
 *
 * The calculation logic is extracted from:
 * - src/app/(shop)/checkout/page.tsx
 * - src/app/(shop)/cart/page.tsx
 * - src/stores/cart-store.ts
 */

import type { CartItem } from '@/types';

// ============================================
// EXTRACTED CALCULATION FUNCTIONS
// These mirror the logic in checkout/page.tsx and cart/page.tsx
// ============================================

/**
 * Tax rate used in calculations (8%)
 */
const TAX_RATE = 0.08;

/**
 * Free shipping threshold in USD
 */
const FREE_SHIPPING_THRESHOLD = 50;

/**
 * Default shipping cost when below threshold
 */
const DEFAULT_SHIPPING_COST = 9.99;

/**
 * Calculate totals from cart items
 * Mirrors: cart-store.ts calculateTotals()
 */
export function calculateTotals(items: CartItem[]): {
  totalItems: number;
  totalAmount: number;
} {
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { totalItems, totalAmount };
}

/**
 * Calculate subtotal from items
 * Simple sum of price * quantity for all items
 */
export function calculateSubtotal(items: Array<{ price: number; quantity: number }>): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

/**
 * Calculate subtotal after discount
 * Ensures result is never negative
 * Mirrors: checkout/page.tsx line 282
 */
export function calculateSubtotalAfterDiscount(subtotal: number, discount: number): number {
  return Math.max(0, subtotal - discount);
}

/**
 * Calculate tax amount
 * Mirrors: checkout/page.tsx line 283
 */
export function calculateTax(subtotalAfterDiscount: number, taxRate: number = TAX_RATE): number {
  return subtotalAfterDiscount * taxRate;
}

/**
 * Calculate shipping cost based on cart subtotal
 * Mirrors: cart/page.tsx lines 178-179
 */
export function calculateShipping(
  subtotal: number,
  freeShippingThreshold: number = FREE_SHIPPING_THRESHOLD,
  defaultShippingCost: number = DEFAULT_SHIPPING_COST
): number {
  return subtotal >= freeShippingThreshold ? 0 : defaultShippingCost;
}

/**
 * Calculate total order amount
 * Mirrors: checkout/page.tsx line 284
 */
export function calculateTotal(
  subtotalAfterDiscount: number,
  shipping: number,
  tax: number
): number {
  return subtotalAfterDiscount + shipping + tax;
}

/**
 * Full checkout calculation
 * Combines all calculations into one function
 */
export function calculateCheckout(params: {
  subtotal: number;
  discount?: number;
  shipping?: number;
  taxRate?: number;
}): {
  subtotal: number;
  discount: number;
  subtotalAfterDiscount: number;
  shipping: number;
  tax: number;
  total: number;
} {
  const { subtotal, discount = 0, shipping = 0, taxRate = TAX_RATE } = params;
  const subtotalAfterDiscount = calculateSubtotalAfterDiscount(subtotal, discount);
  const tax = calculateTax(subtotalAfterDiscount, taxRate);
  const total = calculateTotal(subtotalAfterDiscount, shipping, tax);

  return {
    subtotal,
    discount,
    subtotalAfterDiscount,
    shipping,
    tax,
    total,
  };
}

/**
 * Format price in USD
 * Mirrors: checkout/page.tsx formatPrice()
 */
export function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(price);
}

/**
 * Format price in VND (no decimals)
 * For shipping rates displayed in VND
 */
export function formatPriceVND(price: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(price);
}

/**
 * Round to cents (2 decimal places) for USD
 * Prevents floating-point precision errors
 */
export function roundToCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Round to whole number for VND (no decimals)
 */
export function roundToWhole(amount: number): number {
  return Math.round(amount);
}

// ============================================
// TEST SUITES
// ============================================

describe('Checkout Calculations', () => {
  describe('calculateSubtotal', () => {
    it('should calculate subtotal for single item', () => {
      const items = [{ price: 29.99, quantity: 1 }];
      expect(calculateSubtotal(items)).toBe(29.99);
    });

    it('should calculate subtotal for single item with quantity > 1', () => {
      const items = [{ price: 25.0, quantity: 3 }];
      expect(calculateSubtotal(items)).toBe(75.0);
    });

    it('should calculate subtotal for multiple items', () => {
      const items = [
        { price: 50.0, quantity: 2 },
        { price: 100.0, quantity: 1 },
        { price: 25.0, quantity: 4 },
      ];
      // 50*2 + 100*1 + 25*4 = 100 + 100 + 100 = 300
      expect(calculateSubtotal(items)).toBe(300.0);
    });

    it('should return 0 for empty cart', () => {
      expect(calculateSubtotal([])).toBe(0);
    });

    it('should handle items with zero quantity', () => {
      const items = [
        { price: 50.0, quantity: 0 },
        { price: 25.0, quantity: 2 },
      ];
      expect(calculateSubtotal(items)).toBe(50.0);
    });

    it('should handle decimal prices correctly', () => {
      const items = [
        { price: 19.99, quantity: 2 },
        { price: 5.49, quantity: 3 },
      ];
      // 19.99*2 + 5.49*3 = 39.98 + 16.47 = 56.45
      expect(calculateSubtotal(items)).toBeCloseTo(56.45, 2);
    });

    it('should handle very small prices', () => {
      const items = [{ price: 0.01, quantity: 100 }];
      expect(calculateSubtotal(items)).toBe(1.0);
    });

    it('should handle large quantities', () => {
      const items = [{ price: 10.0, quantity: 1000 }];
      expect(calculateSubtotal(items)).toBe(10000.0);
    });
  });

  describe('calculateTotals (from cart-store)', () => {
    const createCartItem = (overrides: Partial<CartItem> = {}): CartItem => ({
      productId: 'product-1',
      productName: 'Test Product',
      productSlug: 'test-product',
      productImage: '/images/test.jpg',
      price: 100,
      quantity: 1,
      sku: 'SKU-001',
      ...overrides,
    });

    it('should calculate totalItems correctly', () => {
      const items = [
        createCartItem({ quantity: 2 }),
        createCartItem({ productId: 'p2', quantity: 3 }),
        createCartItem({ productId: 'p3', quantity: 1 }),
      ];
      const result = calculateTotals(items);
      expect(result.totalItems).toBe(6);
    });

    it('should calculate totalAmount correctly', () => {
      const items = [
        createCartItem({ price: 50, quantity: 2 }),
        createCartItem({ productId: 'p2', price: 100, quantity: 1 }),
      ];
      const result = calculateTotals(items);
      expect(result.totalAmount).toBe(200);
    });

    it('should return zero for empty cart', () => {
      const result = calculateTotals([]);
      expect(result.totalItems).toBe(0);
      expect(result.totalAmount).toBe(0);
    });
  });

  describe('calculateTax', () => {
    it('should calculate 8% tax correctly', () => {
      const subtotal = 100;
      expect(calculateTax(subtotal)).toBe(8);
    });

    it('should calculate tax for decimal amounts', () => {
      const subtotal = 150.5;
      // 150.5 * 0.08 = 12.04
      expect(calculateTax(subtotal)).toBeCloseTo(12.04, 2);
    });

    it('should return 0 tax for zero subtotal', () => {
      expect(calculateTax(0)).toBe(0);
    });

    it('should handle very small amounts', () => {
      const subtotal = 0.5;
      // 0.5 * 0.08 = 0.04
      expect(calculateTax(subtotal)).toBeCloseTo(0.04, 2);
    });

    it('should handle very large amounts', () => {
      const subtotal = 1000000;
      // 1,000,000 * 0.08 = 80,000
      expect(calculateTax(subtotal)).toBe(80000);
    });

    it('should allow custom tax rate', () => {
      const subtotal = 100;
      const customRate = 0.1; // 10%
      expect(calculateTax(subtotal, customRate)).toBe(10);
    });

    it('should handle zero tax rate', () => {
      const subtotal = 100;
      expect(calculateTax(subtotal, 0)).toBe(0);
    });

    it('should maintain precision for awkward amounts', () => {
      // Test floating-point precision
      const subtotal = 33.33;
      // 33.33 * 0.08 = 2.6664
      const tax = calculateTax(subtotal);
      expect(tax).toBeCloseTo(2.6664, 4);
    });
  });

  describe('calculateSubtotalAfterDiscount', () => {
    it('should subtract discount from subtotal', () => {
      expect(calculateSubtotalAfterDiscount(100, 20)).toBe(80);
    });

    it('should handle zero discount', () => {
      expect(calculateSubtotalAfterDiscount(100, 0)).toBe(100);
    });

    it('should never return negative (discount > subtotal)', () => {
      expect(calculateSubtotalAfterDiscount(50, 100)).toBe(0);
    });

    it('should return 0 when discount equals subtotal', () => {
      expect(calculateSubtotalAfterDiscount(100, 100)).toBe(0);
    });

    it('should handle decimal amounts', () => {
      expect(calculateSubtotalAfterDiscount(99.99, 10.5)).toBeCloseTo(89.49, 2);
    });

    it('should handle very large discount (more than double subtotal)', () => {
      expect(calculateSubtotalAfterDiscount(50, 1000)).toBe(0);
    });
  });

  describe('calculateShipping', () => {
    it('should return free shipping for orders >= $50', () => {
      expect(calculateShipping(50)).toBe(0);
      expect(calculateShipping(75)).toBe(0);
      expect(calculateShipping(100)).toBe(0);
    });

    it('should charge $9.99 for orders < $50', () => {
      expect(calculateShipping(49.99)).toBe(9.99);
      expect(calculateShipping(25)).toBe(9.99);
      expect(calculateShipping(0)).toBe(9.99);
    });

    it('should return free shipping exactly at threshold', () => {
      expect(calculateShipping(50.0)).toBe(0);
    });

    it('should charge for orders just below threshold', () => {
      expect(calculateShipping(49.99)).toBe(9.99);
    });

    it('should allow custom threshold', () => {
      expect(calculateShipping(30, 25)).toBe(0); // Free above $25
      expect(calculateShipping(20, 25)).toBe(9.99); // Charge below $25
    });

    it('should allow custom shipping cost', () => {
      expect(calculateShipping(20, 50, 15.0)).toBe(15.0);
    });

    it('should allow zero threshold (always free)', () => {
      expect(calculateShipping(0, 0)).toBe(0);
      expect(calculateShipping(10, 0)).toBe(0);
    });
  });

  describe('calculateTotal', () => {
    it('should sum subtotalAfterDiscount + shipping + tax', () => {
      const result = calculateTotal(100, 9.99, 8);
      expect(result).toBeCloseTo(117.99, 2);
    });

    it('should handle zero shipping (free shipping)', () => {
      const result = calculateTotal(100, 0, 8);
      expect(result).toBe(108);
    });

    it('should handle zero tax', () => {
      const result = calculateTotal(100, 9.99, 0);
      expect(result).toBeCloseTo(109.99, 2);
    });

    it('should handle all zeros', () => {
      expect(calculateTotal(0, 0, 0)).toBe(0);
    });

    it('should handle decimal precision', () => {
      const result = calculateTotal(89.49, 9.99, 7.16);
      // 89.49 + 9.99 + 7.16 = 106.64
      expect(result).toBeCloseTo(106.64, 2);
    });
  });

  describe('calculateCheckout (full integration)', () => {
    it('should calculate standard checkout correctly', () => {
      const result = calculateCheckout({
        subtotal: 200,
        discount: 20,
        shipping: 0,
      });

      expect(result.subtotal).toBe(200);
      expect(result.discount).toBe(20);
      expect(result.subtotalAfterDiscount).toBe(180);
      expect(result.shipping).toBe(0);
      expect(result.tax).toBe(14.4); // 180 * 0.08
      expect(result.total).toBeCloseTo(194.4, 2); // 180 + 0 + 14.4
    });

    it('should calculate checkout without discount', () => {
      const result = calculateCheckout({
        subtotal: 100,
        shipping: 9.99,
      });

      expect(result.discount).toBe(0);
      expect(result.subtotalAfterDiscount).toBe(100);
      expect(result.tax).toBe(8);
      expect(result.total).toBeCloseTo(117.99, 2);
    });

    it('should handle discount greater than subtotal', () => {
      const result = calculateCheckout({
        subtotal: 50,
        discount: 100,
        shipping: 9.99,
      });

      expect(result.subtotalAfterDiscount).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.total).toBe(9.99); // Only shipping
    });

    it('should handle free shipping', () => {
      const result = calculateCheckout({
        subtotal: 75,
        discount: 0,
        shipping: 0,
      });

      expect(result.shipping).toBe(0);
      expect(result.total).toBe(81); // 75 + 0 + 6 (tax)
    });

    it('should handle all zero values', () => {
      const result = calculateCheckout({
        subtotal: 0,
        discount: 0,
        shipping: 0,
      });

      expect(result.total).toBe(0);
    });

    it('should use custom tax rate', () => {
      const result = calculateCheckout({
        subtotal: 100,
        discount: 0,
        shipping: 0,
        taxRate: 0.1, // 10%
      });

      expect(result.tax).toBe(10);
      expect(result.total).toBe(110);
    });
  });

  describe('formatPrice', () => {
    it('should format whole dollars', () => {
      expect(formatPrice(100)).toBe('$100.00');
    });

    it('should format cents correctly', () => {
      expect(formatPrice(99.99)).toBe('$99.99');
    });

    it('should format zero', () => {
      expect(formatPrice(0)).toBe('$0.00');
    });

    it('should format large amounts with comma', () => {
      expect(formatPrice(1000)).toBe('$1,000.00');
      expect(formatPrice(1000000)).toBe('$1,000,000.00');
    });

    it('should format small amounts', () => {
      expect(formatPrice(0.01)).toBe('$0.01');
      expect(formatPrice(0.5)).toBe('$0.50');
    });

    it('should round to 2 decimal places', () => {
      // Intl.NumberFormat rounds, doesn't truncate
      expect(formatPrice(9.999)).toBe('$10.00');
      expect(formatPrice(9.994)).toBe('$9.99');
    });
  });

  describe('formatPriceVND', () => {
    it('should format without decimals', () => {
      const formatted = formatPriceVND(100000);
      // VND format varies by locale, just check it contains the number
      expect(formatted).toMatch(/100[.,]?000/);
    });

    it('should format large amounts (millions)', () => {
      const formatted = formatPriceVND(1000000);
      expect(formatted).toMatch(/1[.,]?000[.,]?000/);
    });

    it('should round decimals to whole number', () => {
      const formatted = formatPriceVND(99.5);
      // Should round to 100 or show as 99/100
      expect(formatted).toMatch(/(99|100)/);
    });
  });

  describe('roundToCents', () => {
    it('should round to 2 decimal places', () => {
      expect(roundToCents(10.126)).toBe(10.13);
      expect(roundToCents(10.124)).toBe(10.12);
    });

    it('should not change exact values', () => {
      expect(roundToCents(10.12)).toBe(10.12);
    });

    it('should handle banker\'s rounding edge case', () => {
      // JavaScript uses standard rounding, not banker's rounding
      expect(roundToCents(10.125)).toBe(10.13);
    });

    it('should handle very small amounts', () => {
      expect(roundToCents(0.001)).toBe(0);
      expect(roundToCents(0.009)).toBe(0.01);
    });

    it('should handle negative amounts', () => {
      expect(roundToCents(-10.126)).toBe(-10.13);
    });
  });

  describe('roundToWhole', () => {
    it('should round to nearest integer', () => {
      expect(roundToWhole(100.4)).toBe(100);
      expect(roundToWhole(100.5)).toBe(101);
      expect(roundToWhole(100.6)).toBe(101);
    });

    it('should handle exact integers', () => {
      expect(roundToWhole(100)).toBe(100);
    });

    it('should handle large numbers', () => {
      expect(roundToWhole(1234567.89)).toBe(1234568);
    });
  });

  describe('Financial Precision Tests', () => {
    it('should handle classic floating-point error case (0.1 + 0.2)', () => {
      const items = [
        { price: 0.1, quantity: 1 },
        { price: 0.2, quantity: 1 },
      ];
      const subtotal = calculateSubtotal(items);
      // Due to floating-point, 0.1 + 0.2 !== 0.3 exactly
      // Use roundToCents for comparison
      expect(roundToCents(subtotal)).toBe(0.3);
    });

    it('should handle repeated decimal operations', () => {
      // Adding $0.10 ten times
      const items = Array(10).fill({ price: 0.1, quantity: 1 });
      const subtotal = calculateSubtotal(items);
      expect(roundToCents(subtotal)).toBe(1.0);
    });

    it('should calculate correctly for common e-commerce scenarios', () => {
      // Typical order: $19.99 x 2, $29.99 x 1, 10% discount, $5.99 shipping
      const subtotal = 19.99 * 2 + 29.99; // 69.97
      const discount = roundToCents(subtotal * 0.1); // 6.997 -> 7.00
      const shipping = 5.99;

      const result = calculateCheckout({
        subtotal: roundToCents(subtotal),
        discount: discount,
        shipping: shipping,
      });

      expect(roundToCents(result.subtotal)).toBe(69.97);
      expect(result.discount).toBe(7.0);
      expect(roundToCents(result.subtotalAfterDiscount)).toBe(62.97);
      // Tax: 62.97 * 0.08 = 5.0376
      expect(roundToCents(result.tax)).toBeCloseTo(5.04, 2);
    });

    it('should handle penny rounding correctly', () => {
      // Scenario that might cause off-by-one-cent errors
      const subtotal = 9.99;
      const tax = calculateTax(subtotal);
      // 9.99 * 0.08 = 0.7992

      // When displayed, should be $0.80
      expect(roundToCents(tax)).toBe(0.8);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very large order amounts', () => {
      const subtotal = 999999.99;
      const result = calculateCheckout({
        subtotal,
        discount: 0,
        shipping: 0,
      });

      expect(result.subtotalAfterDiscount).toBe(999999.99);
      expect(result.tax).toBeCloseTo(79999.9992, 2);
      expect(result.total).toBeCloseTo(1079999.99, 0);
    });

    it('should handle minimum order amount (1 cent)', () => {
      const result = calculateCheckout({
        subtotal: 0.01,
        discount: 0,
        shipping: 9.99,
      });

      expect(result.subtotalAfterDiscount).toBe(0.01);
      expect(result.tax).toBeCloseTo(0.0008, 4);
      expect(result.total).toBeCloseTo(10, 2);
    });

    it('should handle 100% discount', () => {
      const result = calculateCheckout({
        subtotal: 100,
        discount: 100,
        shipping: 0,
      });

      expect(result.subtotalAfterDiscount).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.total).toBe(0);
    });

    it('should handle negative shipping (credit/refund scenario)', () => {
      // Edge case: shipping credit
      const result = calculateCheckout({
        subtotal: 100,
        discount: 0,
        shipping: -5,
      });

      expect(result.total).toBe(103); // 100 + (-5) + 8
    });

    it('should handle many items with small quantities', () => {
      const items = Array(100)
        .fill(null)
        .map((_, i) => ({
          price: 0.99,
          quantity: 1,
        }));

      const subtotal = calculateSubtotal(items);
      expect(roundToCents(subtotal)).toBe(99.0);
    });

    it('should handle single item with large quantity', () => {
      const items = [{ price: 0.01, quantity: 10000 }];
      const subtotal = calculateSubtotal(items);
      expect(subtotal).toBe(100);
    });

    it('should handle mixed high and low value items', () => {
      const items = [
        { price: 999.99, quantity: 1 },
        { price: 0.01, quantity: 1 },
      ];
      const subtotal = calculateSubtotal(items);
      expect(subtotal).toBe(1000);
    });
  });

  describe('Real-World Scenarios', () => {
    it('should calculate typical small order correctly', () => {
      // Customer buys 2 items, total under free shipping threshold
      const items = [
        { price: 12.99, quantity: 1 },
        { price: 8.99, quantity: 2 },
      ];
      const subtotal = roundToCents(calculateSubtotal(items)); // 30.97
      const shipping = calculateShipping(subtotal); // 9.99 (below $50)

      const result = calculateCheckout({
        subtotal,
        discount: 0,
        shipping,
      });

      expect(result.subtotal).toBe(30.97);
      expect(result.shipping).toBe(9.99);
      expect(roundToCents(result.tax)).toBeCloseTo(2.48, 2); // 30.97 * 0.08
      expect(roundToCents(result.total)).toBeCloseTo(43.44, 2);
    });

    it('should calculate large order with coupon correctly', () => {
      // Customer buys expensive items, gets 20% off, free shipping
      const items = [
        { price: 199.99, quantity: 1 },
        { price: 49.99, quantity: 2 },
      ];
      const subtotal = roundToCents(calculateSubtotal(items)); // 299.97
      const discount = roundToCents(subtotal * 0.2); // 59.99
      const shipping = calculateShipping(subtotal); // 0 (free)

      const result = calculateCheckout({
        subtotal,
        discount,
        shipping,
      });

      expect(result.subtotalAfterDiscount).toBeCloseTo(239.98, 2);
      expect(roundToCents(result.tax)).toBeCloseTo(19.2, 2);
      expect(roundToCents(result.total)).toBeCloseTo(259.18, 2);
    });

    it('should handle flash sale with deep discount', () => {
      // 70% off flash sale
      const subtotal = 150;
      const discount = 105; // 70% off

      const result = calculateCheckout({
        subtotal,
        discount,
        shipping: 0,
      });

      expect(result.subtotalAfterDiscount).toBe(45);
      expect(result.tax).toBe(3.6);
      expect(result.total).toBe(48.6);
    });

    it('should handle checkout with exact free shipping threshold', () => {
      const subtotal = 50.0; // Exactly at threshold

      const result = calculateCheckout({
        subtotal,
        discount: 0,
        shipping: calculateShipping(subtotal),
      });

      expect(result.shipping).toBe(0);
      expect(result.tax).toBe(4);
      expect(result.total).toBe(54);
    });

    it('should handle checkout just below free shipping threshold', () => {
      const subtotal = 49.99;

      const result = calculateCheckout({
        subtotal,
        discount: 0,
        shipping: calculateShipping(subtotal),
      });

      expect(result.shipping).toBe(9.99);
      expect(roundToCents(result.tax)).toBeCloseTo(4.0, 2);
      expect(roundToCents(result.total)).toBeCloseTo(63.98, 2);
    });
  });

  describe('Tax Precision Edge Cases', () => {
    it('should handle tax on $1', () => {
      const tax = calculateTax(1);
      expect(tax).toBe(0.08);
    });

    it('should handle tax on $0.01', () => {
      const tax = calculateTax(0.01);
      expect(tax).toBe(0.0008);
      expect(roundToCents(tax)).toBe(0);
    });

    it('should handle tax on $12.50 (clean calculation)', () => {
      const tax = calculateTax(12.5);
      expect(tax).toBe(1);
    });

    it('should handle tax rounding for display', () => {
      // Various amounts that produce awkward tax values
      const testCases = [
        { subtotal: 10.0, expectedTax: 0.8 },
        { subtotal: 15.0, expectedTax: 1.2 },
        { subtotal: 33.33, expectedTax: 2.67 }, // rounds from 2.6664
        { subtotal: 66.66, expectedTax: 5.33 }, // rounds from 5.3328
        { subtotal: 99.99, expectedTax: 8.0 }, // rounds from 7.9992
      ];

      testCases.forEach(({ subtotal, expectedTax }) => {
        const tax = calculateTax(subtotal);
        expect(roundToCents(tax)).toBeCloseTo(expectedTax, 2);
      });
    });
  });

  describe('Discount Validation', () => {
    it('should handle percentage discount calculation', () => {
      const subtotal = 100;
      const percentOff = 15;
      const discount = roundToCents(subtotal * (percentOff / 100));

      expect(discount).toBe(15);

      const result = calculateCheckout({
        subtotal,
        discount,
        shipping: 0,
      });

      expect(result.subtotalAfterDiscount).toBe(85);
    });

    it('should handle fixed amount discount', () => {
      const subtotal = 75;
      const discount = 10; // $10 off

      const result = calculateCheckout({
        subtotal,
        discount,
        shipping: 0,
      });

      expect(result.subtotalAfterDiscount).toBe(65);
      expect(result.tax).toBe(5.2);
    });

    it('should prevent negative total with oversized discount', () => {
      // Ensure even with huge discount, we don't go negative
      const result = calculateCheckout({
        subtotal: 25,
        discount: 1000,
        shipping: 9.99,
      });

      expect(result.subtotalAfterDiscount).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.total).toBe(9.99); // Only shipping
      expect(result.total).toBeGreaterThanOrEqual(0);
    });

    it('should calculate tax on discounted amount, not original', () => {
      const subtotal = 100;
      const discount = 50;

      const result = calculateCheckout({
        subtotal,
        discount,
        shipping: 0,
      });

      // Tax should be on $50, not $100
      expect(result.tax).toBe(4); // 50 * 0.08
      expect(result.tax).not.toBe(8); // Not 100 * 0.08
    });
  });

  describe('VND Currency Handling', () => {
    it('should round VND amounts to whole numbers', () => {
      const amountVND = 150000.5;
      expect(roundToWhole(amountVND)).toBe(150001);
    });

    it('should handle typical VND order amounts', () => {
      // VND amounts are typically large (no cents)
      const subtotalVND = 2500000; // 2.5 million VND
      const result = calculateCheckout({
        subtotal: subtotalVND,
        discount: 250000,
        shipping: 30000,
        taxRate: 0.1, // 10% VAT in Vietnam
      });

      expect(result.subtotalAfterDiscount).toBe(2250000);
      expect(result.tax).toBe(225000);
      expect(result.total).toBe(2505000);
    });

    it('should format VND without decimals', () => {
      const formatted = formatPriceVND(1500000);
      // Should not contain decimal point for VND
      expect(formatted).not.toMatch(/\.\d{2}$/);
    });
  });
});
