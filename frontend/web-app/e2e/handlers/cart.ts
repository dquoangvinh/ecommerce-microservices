/**
 * MSW handlers for Cart API
 *
 * These handlers mock the cart-service API endpoints.
 * Used with Next.js testProxy for E2E tests.
 *
 * Note: Cart is typically stored in Redis and accessed via API Gateway
 * API Base URL: http://localhost:8080/api/v1/cart
 */

import { http, HttpResponse } from 'msw';
import { mockProducts } from './products';

// API base URL
const API_BASE = 'http://localhost:8080';

/**
 * Mock cart state (in-memory for tests)
 */
let mockCartItems: Array<{
  id: string;
  productId: string;
  product: (typeof mockProducts)[0];
  quantity: number;
  price: number;
}> = [];

/**
 * Reset cart state (call between tests)
 */
export function resetMockCart() {
  mockCartItems = [];
}

/**
 * Pre-populate cart with items (for tests that need items in cart)
 */
export function populateMockCart(items?: typeof mockCartItems) {
  if (items) {
    mockCartItems = items;
  } else {
    // Default: add first product
    const product = mockProducts[0];
    mockCartItems = [
      {
        id: 'cart-item-001',
        productId: product.id,
        product,
        quantity: 1,
        price: product.price,
      },
    ];
  }
}

/**
 * Handler: GET /api/v1/cart
 * Get current cart
 */
export const getCartHandler = http.get(`${API_BASE}/api/v1/cart`, () => {
  const subtotal = mockCartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return HttpResponse.json({
    success: true,
    data: {
      items: mockCartItems,
      itemCount: mockCartItems.reduce((sum, item) => sum + item.quantity, 0),
      subtotal,
      total: subtotal,
      currency: 'VND',
    },
  });
});

/**
 * Handler: POST /api/v1/cart/items
 * Add item to cart
 */
export const addToCartHandler = http.post(
  `${API_BASE}/api/v1/cart/items`,
  async ({ request }) => {
    const body = await request.json() as {
      productId: string;
      quantity: number;
    };

    const product = mockProducts.find((p) => p.id === body.productId);
    if (!product) {
      return HttpResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    // Check if item already in cart
    const existingItem = mockCartItems.find(
      (item) => item.productId === body.productId
    );

    if (existingItem) {
      existingItem.quantity += body.quantity || 1;
    } else {
      mockCartItems.push({
        id: `cart-item-${Date.now()}`,
        productId: body.productId,
        product,
        quantity: body.quantity || 1,
        price: product.price,
      });
    }

    const subtotal = mockCartItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    return HttpResponse.json(
      {
        success: true,
        message: 'Item added to cart',
        data: {
          items: mockCartItems,
          itemCount: mockCartItems.reduce((sum, item) => sum + item.quantity, 0),
          subtotal,
          total: subtotal,
        },
      },
      { status: 201 }
    );
  }
);

/**
 * Handler: PUT /api/v1/cart/items/:itemId
 * Update cart item quantity
 */
export const updateCartItemHandler = http.put(
  `${API_BASE}/api/v1/cart/items/:itemId`,
  async ({ params, request }) => {
    const { itemId } = params;
    const body = await request.json() as { quantity: number };

    const item = mockCartItems.find((i) => i.id === itemId);
    if (!item) {
      return HttpResponse.json(
        { success: false, error: 'Cart item not found' },
        { status: 404 }
      );
    }

    item.quantity = body.quantity;

    // Remove if quantity is 0
    if (item.quantity <= 0) {
      mockCartItems = mockCartItems.filter((i) => i.id !== itemId);
    }

    const subtotal = mockCartItems.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0
    );

    return HttpResponse.json({
      success: true,
      data: {
        items: mockCartItems,
        itemCount: mockCartItems.reduce((sum, i) => sum + i.quantity, 0),
        subtotal,
        total: subtotal,
      },
    });
  }
);

/**
 * Handler: DELETE /api/v1/cart/items/:itemId
 * Remove item from cart
 */
export const removeCartItemHandler = http.delete(
  `${API_BASE}/api/v1/cart/items/:itemId`,
  ({ params }) => {
    const { itemId } = params;
    mockCartItems = mockCartItems.filter((i) => i.id !== itemId);

    const subtotal = mockCartItems.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0
    );

    return HttpResponse.json({
      success: true,
      message: 'Item removed from cart',
      data: {
        items: mockCartItems,
        itemCount: mockCartItems.reduce((sum, i) => sum + i.quantity, 0),
        subtotal,
        total: subtotal,
      },
    });
  }
);

/**
 * Handler: DELETE /api/v1/cart
 * Clear cart
 */
export const clearCartHandler = http.delete(`${API_BASE}/api/v1/cart`, () => {
  mockCartItems = [];

  return HttpResponse.json({
    success: true,
    message: 'Cart cleared',
    data: {
      items: [],
      itemCount: 0,
      subtotal: 0,
      total: 0,
    },
  });
});

/**
 * All cart handlers combined
 */
export const cartHandlers = [
  getCartHandler,
  addToCartHandler,
  updateCartItemHandler,
  removeCartItemHandler,
  clearCartHandler,
];
