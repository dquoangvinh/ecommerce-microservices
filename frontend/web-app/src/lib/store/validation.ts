'use client';

import { z } from 'zod';
import type { Cart, CartItem } from '@/types';

/**
 * Cart Item Schema for validation
 */
const cartItemSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  productSlug: z.string().min(1),
  productImage: z.string().optional(),
  sku: z.string().min(1),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive(),
});

/**
 * Cart Schema for validation
 */
const cartSchema = z.object({
  userId: z.string(),
  items: z.array(cartItemSchema),
  totalItems: z.number().int().nonnegative(),
  totalAmount: z.number().nonnegative(),
  updatedAt: z.string(),
});

/**
 * Validation result type
 */
export interface ValidationResult<T> {
  success: boolean;
  data: T | null;
  errors: string[];
}

/**
 * Validate cart data from storage
 */
export function validateCart(data: unknown): ValidationResult<Cart> {
  try {
    // Handle null/undefined
    if (data === null || data === undefined) {
      return { success: true, data: null, errors: [] };
    }

    // Validate with Zod schema
    const result = cartSchema.safeParse(data);

    if (result.success) {
      // Additional business logic validation
      const cart = result.data;
      const errors: string[] = [];

      // Check for expired items (7+ days old)
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const cartDate = new Date(cart.updatedAt).getTime();
      if (cartDate < sevenDaysAgo) {
        errors.push('Cart data is stale (older than 7 days)');
        return { success: false, data: null, errors };
      }

      // Validate totals match items
      const calculatedTotalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
      const calculatedTotalAmount = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      if (Math.abs(calculatedTotalItems - cart.totalItems) > 0) {
        // Auto-fix totals instead of failing
        cart.totalItems = calculatedTotalItems;
      }

      if (Math.abs(calculatedTotalAmount - cart.totalAmount) > 0.01) {
        // Auto-fix totals instead of failing
        cart.totalAmount = calculatedTotalAmount;
      }

      // Remove any invalid items (quantity <= 0, negative price)
      cart.items = cart.items.filter(
        (item) => item.quantity > 0 && item.price >= 0
      );

      // Recalculate after filtering
      cart.totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
      cart.totalAmount = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      return { success: true, data: cart.items.length > 0 ? cart : null, errors: [] };
    }

    // Extract error messages from Zod
    const errors = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`
    );
    return { success: false, data: null, errors };
  } catch (error) {
    return {
      success: false,
      data: null,
      errors: [(error as Error).message || 'Unknown validation error'],
    };
  }
}

/**
 * Validate a single cart item
 */
export function validateCartItem(data: unknown): ValidationResult<CartItem> {
  try {
    const result = cartItemSchema.safeParse(data);

    if (result.success) {
      return { success: true, data: result.data, errors: [] };
    }

    const errors = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`
    );
    return { success: false, data: null, errors };
  } catch (error) {
    return {
      success: false,
      data: null,
      errors: [(error as Error).message || 'Unknown validation error'],
    };
  }
}

/**
 * Sanitize cart data by removing invalid items
 */
export function sanitizeCart(cart: Cart): Cart {
  const validItems = cart.items.filter((item) => {
    const validation = validateCartItem(item);
    return validation.success;
  });

  const totalItems = validItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = validItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    ...cart,
    items: validItems,
    totalItems,
    totalAmount,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Check if two cart items are equal (same product)
 */
export function areCartItemsEqual(a: CartItem, b: CartItem): boolean {
  return a.productId === b.productId && a.sku === b.sku;
}

/**
 * Merge two cart item arrays, combining quantities for same products
 */
export function mergeCartItems(local: CartItem[], server: CartItem[]): CartItem[] {
  const merged = new Map<string, CartItem>();

  // Add server items first (they take priority for price/name updates)
  for (const item of server) {
    merged.set(item.productId, { ...item });
  }

  // Merge local items
  for (const item of local) {
    const existing = merged.get(item.productId);
    if (existing) {
      // Combine quantities, but use server's price (might be updated)
      existing.quantity = Math.max(existing.quantity, item.quantity);
    } else {
      // Add local-only items
      merged.set(item.productId, { ...item });
    }
  }

  return Array.from(merged.values());
}
