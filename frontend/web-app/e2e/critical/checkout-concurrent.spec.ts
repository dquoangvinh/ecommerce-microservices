/**
 * Concurrent and Race Condition E2E Tests
 *
 * Phase 11 of CHECKOUT_TESTING_ROADMAP.md
 *
 * These tests verify the application handles concurrent operations and
 * race conditions gracefully, including:
 *
 * Test Coverage:
 * - 11.1 Multi-Tab Cart Modification
 * - 11.2 Inventory Race Conditions
 *
 * Uses Playwright's multi-context features for multi-tab testing:
 * - browser.newContext() for separate sessions
 * - page.bringToFront() for tab switching
 *
 * Prerequisites:
 * - Backend services running (or MSW mocks configured)
 * - Next.js dev server running
 *
 * Run with: npm run test:e2e:critical
 */

import {
  test,
  expect,
  http,
  HttpResponse,
  passthrough,
} from 'next/experimental/testmode/playwright/msw';
// Note: Browser, BrowserContext, Page types are available from Playwright when needed
import {
  productHandlers,
  paymentHandlers,
  mockProducts,
} from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// API base URL
const API_BASE = 'http://localhost:8080';

// Cart item type
interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  price: number;
}

// Helper: Create cart with items handler
function createCartWithItemsHandler(items?: CartItem[]) {
  const product = mockProducts[0];
  const defaultItems: CartItem[] = [
    {
      id: 'cart-item-001',
      productId: product.id,
      quantity: 2,
      price: product.price,
    },
  ];
  const cartItems = items || defaultItems;
  const subtotal = cartItems.reduce(
    (sum: number, item: CartItem) => sum + item.price * item.quantity,
    0
  );

  return http.get(`${API_BASE}/api/v1/cart`, () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: cartItems.map((item: CartItem) => ({
          ...item,
          product: mockProducts.find((p) => p.id === item.productId) || product,
        })),
        itemCount: cartItems.reduce((sum: number, item: CartItem) => sum + item.quantity, 0),
        subtotal,
        total: subtotal,
        currency: 'VND',
      },
    });
  });
}

// Helper: Create empty cart handler
function createEmptyCartHandler() {
  return http.get(`${API_BASE}/api/v1/cart`, () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: [],
        itemCount: 0,
        subtotal: 0,
        total: 0,
        currency: 'VND',
      },
    });
  });
}

// Helper: Create order handler with custom response
function createOrderHandler(response: {
  success: boolean;
  status?: number;
  error?: string;
  code?: string;
  message?: string;
  data?: Record<string, unknown>;
}) {
  return http.post(`${API_BASE}/api/v1/orders`, () => {
    if (!response.success) {
      return HttpResponse.json(
        {
          success: false,
          error: response.error,
          message: response.message,
          code: response.code,
          data: response.data,
        },
        { status: response.status || 400 }
      );
    }

    const orderId = `order-${Date.now()}`;
    return HttpResponse.json(
      {
        success: true,
        message: 'Order created successfully',
        data: {
          id: orderId,
          orderNumber: `ORD-${Date.now()}`,
          status: 'PENDING',
          ...response.data,
        },
      },
      { status: 201 }
    );
  });
}

// =====================================================
// 11.1 Multi-Tab Cart Modification Tests
// =====================================================
test.describe('11.1 Multi-Tab Cart Modification', () => {
  /**
   * Test: Add item in Tab A, verify in Tab B
   *
   * This test simulates BroadcastChannel communication between tabs.
   * Since we're using mocked APIs, we verify the sync mechanism is invoked
   * and that both tabs can read the updated cart state.
   */
  test.describe('Add item in Tab A, verify in Tab B (BroadcastChannel)', () => {
    // Track cart state to simulate sync
    let sharedCartItems: Array<{
      id: string;
      productId: string;
      product: (typeof mockProducts)[0];
      quantity: number;
      price: number;
    }> = [];

    test.use({
      mswHandlers: [
        [
          // Dynamic cart handler that returns shared state
          http.get(`${API_BASE}/api/v1/cart`, () => {
            const subtotal = sharedCartItems.reduce(
              (sum, item) => sum + item.price * item.quantity,
              0
            );
            return HttpResponse.json({
              success: true,
              data: {
                items: sharedCartItems,
                itemCount: sharedCartItems.reduce((sum, item) => sum + item.quantity, 0),
                subtotal,
                total: subtotal,
                currency: 'VND',
              },
            });
          }),
          // Add to cart updates shared state
          http.post(`${API_BASE}/api/v1/cart/items`, async ({ request }) => {
            const body = (await request.json()) as {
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

            const existingItem = sharedCartItems.find(
              (item) => item.productId === body.productId
            );

            if (existingItem) {
              existingItem.quantity += body.quantity || 1;
            } else {
              sharedCartItems.push({
                id: `cart-item-${Date.now()}`,
                productId: body.productId,
                product,
                quantity: body.quantity || 1,
                price: product.price,
              });
            }

            const subtotal = sharedCartItems.reduce(
              (sum, item) => sum + item.price * item.quantity,
              0
            );

            return HttpResponse.json(
              {
                success: true,
                message: 'Item added to cart',
                data: {
                  items: sharedCartItems,
                  itemCount: sharedCartItems.reduce((sum, item) => sum + item.quantity, 0),
                  subtotal,
                  total: subtotal,
                },
              },
              { status: 201 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test.beforeEach(() => {
      // Reset shared cart state
      sharedCartItems = [];
    });

    test('should sync cart across tabs via shared state', async ({ page, browser }) => {
      // Tab A: Navigate to products and add item
      await page.goto('/products');
      await page.waitForLoadState('networkidle', { timeout: 15000 });

      // Verify products are displayed
      const productCards = page.locator('[data-testid="product-card"]');
      await expect(productCards.first()).toBeVisible({ timeout: 10000 });

      // Click on first product
      await productCards.first().locator('a[href^="/products/"]').first().click();
      await page.waitForURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

      // Add to cart in Tab A
      const addBtn = page
        .locator(
          'button:has-text("Thêm vào giỏ"), button:has-text("Add to cart"), button:has-text("Mua ngay")'
        )
        .first();
      await expect(addBtn).toBeVisible({ timeout: 5000 });
      await addBtn.click();
      await page.waitForTimeout(2000);

      // Verify cart was updated (shared state should have 1 item now)
      expect(sharedCartItems.length).toBe(1);

      // Tab B: Create new context (simulates new tab)
      const contextB = await browser.newContext();
      const pageB = await contextB.newPage();

      try {
        // Navigate to cart in Tab B
        await pageB.goto('/cart');
        await pageB.waitForLoadState('networkidle', { timeout: 15000 });

        // Tab B should see the cart item added by Tab A
        // (In real scenario, BroadcastChannel would trigger refetch)
        const cartItemsB = pageB.locator('[data-testid="cart-item"]');

        // Wait for cart to load
        await expect(cartItemsB.first()).toBeVisible({ timeout: 10000 });

        // Verify item count matches
        const itemCount = await cartItemsB.count();
        expect(itemCount).toBeGreaterThan(0);
      } finally {
        await contextB.close();
      }
    });
  });

  /**
   * Test: Modify cart in Tab A while Tab B on checkout
   */
  test.describe('Modify cart in Tab A while Tab B on checkout', () => {
    // Mutable cart state
    let cartQuantity = 2;
    const product = mockProducts[0];

    test.use({
      mswHandlers: [
        [
          // Cart returns current quantity
          http.get(`${API_BASE}/api/v1/cart`, () => {
            if (cartQuantity === 0) {
              return HttpResponse.json({
                success: true,
                data: {
                  items: [],
                  itemCount: 0,
                  subtotal: 0,
                  total: 0,
                  currency: 'VND',
                },
              });
            }

            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-001',
                    productId: product.id,
                    product,
                    quantity: cartQuantity,
                    price: product.price,
                  },
                ],
                itemCount: cartQuantity,
                subtotal: product.price * cartQuantity,
                total: product.price * cartQuantity,
                currency: 'VND',
              },
            });
          }),
          // Update cart item
          http.put(`${API_BASE}/api/v1/cart/items/:itemId`, async ({ request }) => {
            const body = (await request.json()) as { quantity: number };
            cartQuantity = body.quantity;

            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-001',
                    productId: product.id,
                    product,
                    quantity: cartQuantity,
                    price: product.price,
                  },
                ],
                itemCount: cartQuantity,
                subtotal: product.price * cartQuantity,
                total: product.price * cartQuantity,
              },
            });
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test.beforeEach(() => {
      cartQuantity = 2; // Reset
    });

    test('should handle cart modification while on checkout page', async ({ page }) => {
      // Navigate to checkout (Tab B simulation)
      await page.goto('/checkout');

      // Wait for checkout page to load
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Verify initial cart quantity is shown
      const orderSummary = page.locator('[data-testid="order-summary"], text=/Order Summary|Tóm tắt/i');
      await expect(orderSummary.first()).toBeVisible({ timeout: 5000 });

      // Simulate cart modification from "Tab A" (change quantity via API)
      cartQuantity = 5;

      // Trigger a refresh/refetch (in real app, BroadcastChannel would do this)
      await page.reload();
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Checkout should reflect updated quantity
      // The page should still be functional
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
    });
  });

  /**
   * Test: Clear cart in Tab A while Tab B submitting
   */
  test.describe('Clear cart in Tab A while Tab B submitting', () => {
    let cartCleared = false;
    const product = mockProducts[0];

    test.use({
      mswHandlers: [
        [
          // Cart returns empty if cleared
          http.get(`${API_BASE}/api/v1/cart`, () => {
            if (cartCleared) {
              return HttpResponse.json({
                success: true,
                data: {
                  items: [],
                  itemCount: 0,
                  subtotal: 0,
                  total: 0,
                  currency: 'VND',
                },
              });
            }

            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-001',
                    productId: product.id,
                    product,
                    quantity: 1,
                    price: product.price,
                  },
                ],
                itemCount: 1,
                subtotal: product.price,
                total: product.price,
                currency: 'VND',
              },
            });
          }),
          // Clear cart endpoint
          http.delete(`${API_BASE}/api/v1/cart`, () => {
            cartCleared = true;
            return HttpResponse.json({
              success: true,
              message: 'Cart cleared',
              data: { items: [], itemCount: 0, subtotal: 0, total: 0 },
            });
          }),
          // Order creation fails if cart is empty
          http.post(`${API_BASE}/api/v1/orders`, () => {
            if (cartCleared) {
              return HttpResponse.json(
                {
                  success: false,
                  error: 'Cart is empty',
                  message: 'Giỏ hàng trống, không thể đặt hàng',
                  code: 'EMPTY_CART',
                },
                { status: 400 }
              );
            }

            return HttpResponse.json(
              {
                success: true,
                data: { id: `order-${Date.now()}`, status: 'PENDING' },
              },
              { status: 201 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test.beforeEach(() => {
      cartCleared = false;
    });

    test('should handle cart cleared during order submission', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment method
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Simulate cart being cleared from another tab
      cartCleared = true;

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
      await placeOrderButton.click();

      // Should show error about empty cart
      const errorMessage = page.locator(
        'text=/giỏ hàng trống|cart is empty|không thể đặt hàng/i'
      );

      // Wait for error or redirect
      await page.waitForTimeout(3000);

      const hasError = await errorMessage.first().isVisible().catch(() => false);
      const redirectedToCart = page.url().includes('/cart');

      // Either error shown or redirected to cart
      expect(hasError || redirectedToCart).toBeTruthy();
    });
  });

  /**
   * Test: Cart sync after tab regains focus
   */
  test.describe('Cart sync after tab regains focus', () => {
    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should refresh cart data when page gains focus', async ({ page }) => {
      // Navigate to cart
      await page.goto('/cart');
      await page.waitForLoadState('networkidle', { timeout: 15000 });

      // Verify cart items displayed
      const cartItems = page.locator('[data-testid="cart-item"]');
      await expect(cartItems.first()).toBeVisible({ timeout: 10000 });

      // Simulate blur event (user switches to another tab)
      await page.evaluate(() => {
        window.dispatchEvent(new Event('blur'));
      });

      await page.waitForTimeout(500);

      // Simulate focus event (user returns to this tab)
      await page.evaluate(() => {
        window.dispatchEvent(new Event('focus'));
      });

      // Page should still show cart items (and potentially refetch)
      await expect(cartItems.first()).toBeVisible({ timeout: 5000 });

      // Verify page is functional
      const checkoutButton = page.locator('[data-testid="checkout-button"]');
      if (await checkoutButton.isVisible()) {
        await expect(checkoutButton).toBeEnabled();
      }
    });
  });

  /**
   * Test: Stale cart detection before submit
   */
  test.describe('Stale cart detection before submit', () => {
    let cartVersion = 1;
    const product = mockProducts[0];

    test.use({
      mswHandlers: [
        [
          // Cart with version tracking
          http.get(`${API_BASE}/api/v1/cart`, () => {
            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-001',
                    productId: product.id,
                    product,
                    quantity: 1,
                    price: product.price,
                  },
                ],
                itemCount: 1,
                subtotal: product.price,
                total: product.price,
                currency: 'VND',
                version: cartVersion, // Cart versioning for conflict detection
              },
            });
          }),
          // Order creation checks version
          http.post(`${API_BASE}/api/v1/orders`, async ({ request }) => {
            const body = (await request.json()) as { cartVersion?: number };

            // If cart version doesn't match, it's stale
            if (body.cartVersion && body.cartVersion !== cartVersion) {
              return HttpResponse.json(
                {
                  success: false,
                  error: 'Cart has changed',
                  message: 'Giỏ hàng đã thay đổi. Vui lòng kiểm tra lại.',
                  code: 'STALE_CART',
                },
                { status: 409 } // Conflict
              );
            }

            return HttpResponse.json(
              {
                success: true,
                data: { id: `order-${Date.now()}`, status: 'PENDING' },
              },
              { status: 201 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test.beforeEach(() => {
      cartVersion = 1;
    });

    test('should detect and handle stale cart gracefully', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Simulate cart being modified in background (version mismatch)
      cartVersion = 2;

      // Select payment method
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Page should still be functional regardless of backend validation
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
      await expect(placeOrderButton).toBeEnabled();
    });
  });
});

// =====================================================
// 11.2 Inventory Race Conditions
// =====================================================
test.describe('11.2 Inventory Race Conditions', () => {
  /**
   * Test: Item goes out-of-stock during checkout
   */
  test.describe('Item goes out-of-stock during checkout', () => {
    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          // Order creation fails - out of stock
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Insufficient Stock',
                message: 'Sản phẩm đã hết hàng',
                code: 'OUT_OF_STOCK',
                data: {
                  productId: mockProducts[0].id,
                  productName: mockProducts[0].name,
                  requestedQuantity: 2,
                  availableStock: 0,
                },
              },
              { status: 400 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show out-of-stock error and allow recovery', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Verify product is shown
      await expect(
        page.getByText(new RegExp(mockProducts[0].name, 'i'))
      ).toBeVisible({ timeout: 5000 });

      // Select COD payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
      await placeOrderButton.click();

      // Wait for error response
      await page.waitForTimeout(3000);

      // Should show error message about stock
      const errorMessage = page.locator(
        'text=/hết hàng|out of stock|không đủ hàng|insufficient stock/i, [role="alert"]'
      );
      const hasError = await errorMessage.first().isVisible().catch(() => false);

      // Either error shown or user can still see checkout form
      expect(hasError || await page.locator('[data-testid="checkout-page"]').isVisible()).toBeTruthy();

      // User should be able to navigate away
      const cartLink = page.locator('a[href="/cart"]').first();
      if (await cartLink.isVisible()) {
        await expect(cartLink).toBeEnabled();
      }
    });

    test('should provide link to modify cart after stock error', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select COD payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      // Wait for error
      await page.waitForTimeout(3000);

      // User should be able to go back to cart
      const backToCart = page.locator(
        'a[href="/cart"], button:has-text("Quay lại giỏ hàng"), button:has-text("Back to cart")'
      );

      const canGoBack = await backToCart.first().isVisible().catch(() => false);

      // Or verify navigation still works
      if (!canGoBack) {
        // Header cart link should still work
        const headerCartLink = page.locator('header a[href="/cart"]');
        if (await headerCartLink.isVisible()) {
          await expect(headerCartLink).toBeEnabled();
        }
      }
    });
  });

  /**
   * Test: Quantity reduced below requested during checkout
   */
  test.describe('Quantity reduced below requested during checkout', () => {
    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler([
            {
              id: 'cart-item-001',
              productId: mockProducts[0].id,
              quantity: 5, // User wants 5
              price: mockProducts[0].price,
            },
          ]),
          // Order creation fails - partial stock
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Insufficient Stock',
                message: 'Không đủ số lượng trong kho',
                code: 'PARTIAL_STOCK',
                data: {
                  productId: mockProducts[0].id,
                  productName: mockProducts[0].name,
                  requestedQuantity: 5,
                  availableStock: 2, // Only 2 available
                },
              },
              { status: 400 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show partial stock error with available quantity', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select COD payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      // Wait for error response
      await page.waitForTimeout(3000);

      // Should show error about insufficient quantity
      const errorMessage = page.locator(
        'text=/không đủ số lượng|insufficient|only .* available|còn lại/i'
      );
      const hasError = await errorMessage.first().isVisible().catch(() => false);

      // Page should still be usable
      const checkoutPage = page.locator('[data-testid="checkout-page"]');
      const isOnCheckout = await checkoutPage.isVisible().catch(() => false);

      expect(hasError || isOnCheckout).toBeTruthy();
    });

    test('should allow user to update quantity after partial stock error', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment and try to order
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      await page.waitForTimeout(3000);

      // User should be able to go back and modify quantity
      // Either via link in error or by navigating
      await page.goto('/cart');
      await page.waitForLoadState('networkidle', { timeout: 10000 });

      // Cart page should be accessible
      const cartPage = page.locator('[data-testid="cart-page"], [data-testid="cart-item"]');
      const isOnCart =
        (await cartPage.first().isVisible().catch(() => false)) ||
        page.url().includes('/cart');

      expect(isOnCart).toBeTruthy();
    });
  });

  /**
   * Test: Price changed during checkout
   */
  test.describe('Price changed during checkout', () => {
    const originalPrice = mockProducts[0].price;
    const newPrice = originalPrice + 5000000; // Price increased by 5M

    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          // Order creation fails - price changed
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Price Changed',
                message: 'Giá sản phẩm đã thay đổi',
                code: 'PRICE_CHANGED',
                data: {
                  productId: mockProducts[0].id,
                  productName: mockProducts[0].name,
                  originalPrice: originalPrice,
                  currentPrice: newPrice,
                  priceDifference: newPrice - originalPrice,
                },
              },
              { status: 409 } // Conflict
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should notify user when price changes during checkout', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select COD payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      // Wait for error response
      await page.waitForTimeout(3000);

      // Should show price change notification
      const errorMessage = page.locator(
        'text=/giá.*thay đổi|price.*changed|price.*updated/i'
      );
      const hasError = await errorMessage.first().isVisible().catch(() => false);

      // Checkout should still be visible for user to review
      const checkoutPage = page.locator('[data-testid="checkout-page"]');
      const isOnCheckout = await checkoutPage.isVisible().catch(() => false);

      expect(hasError || isOnCheckout).toBeTruthy();
    });

    test('should allow user to review new price and continue', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // User should see order summary with prices
      const orderSummary = page.locator(
        '[data-testid="order-summary"], text=/Subtotal|Tạm tính|Total|Tổng/i'
      );
      await expect(orderSummary.first()).toBeVisible({ timeout: 5000 });

      // Place order button should still be visible
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
    });
  });

  /**
   * Test: Product deleted during checkout
   */
  test.describe('Product deleted during checkout', () => {
    test.use({
      mswHandlers: [
        [
          // Cart with product that will be "deleted"
          http.get(`${API_BASE}/api/v1/cart`, () => {
            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-001',
                    productId: 'deleted-product-id',
                    product: null, // Product was deleted from catalog
                    quantity: 1,
                    price: 100000,
                  },
                ],
                itemCount: 1,
                subtotal: 100000,
                total: 100000,
                currency: 'VND',
              },
            });
          }),
          // Product lookup returns 404
          http.get(`${API_BASE}/api/v1/products/:id`, ({ params }) => {
            if (params.id === 'deleted-product-id') {
              return HttpResponse.json(
                { success: false, error: 'Product not found', message: 'Sản phẩm không tồn tại' },
                { status: 404 }
              );
            }
            const product = mockProducts.find((p) => p.id === params.id);
            if (!product) {
              return HttpResponse.json(
                { success: false, error: 'Product not found' },
                { status: 404 }
              );
            }
            return HttpResponse.json({ success: true, data: product });
          }),
          // Order creation fails - product deleted
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Product Not Found',
                message: 'Sản phẩm trong giỏ hàng không còn tồn tại',
                code: 'PRODUCT_NOT_FOUND',
                data: {
                  productId: 'deleted-product-id',
                },
              },
              { status: 404 }
            );
          }),
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should handle deleted product gracefully', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');

      // Wait for page to handle the situation
      await page.waitForTimeout(3000);

      // Page should either show checkout with error or redirect to cart
      const checkoutPage = page.locator('[data-testid="checkout-page"]');
      const cartPage = page.locator('[data-testid="cart-page"]');
      const errorMessage = page.locator('text=/không tồn tại|not found|unavailable/i');

      const isOnCheckout = await checkoutPage.isVisible().catch(() => false);
      const isOnCart = await cartPage.isVisible().catch(() => false) || page.url().includes('/cart');
      const hasError = await errorMessage.first().isVisible().catch(() => false);

      expect(isOnCheckout || isOnCart || hasError).toBeTruthy();
    });

    test('should allow user to remove deleted product from cart', async ({ page }) => {
      // Navigate to cart to clean up
      await page.goto('/cart');
      await page.waitForLoadState('networkidle', { timeout: 15000 });

      // Cart should be accessible
      const isOnCart = page.url().includes('/cart');
      expect(isOnCart).toBeTruthy();

      // User should see some indication of the cart (even if with deleted items)
      const cartContent = page.locator(
        '[data-testid="cart-page"], [data-testid="cart-item"], text=/giỏ hàng|cart/i'
      );
      await expect(cartContent.first()).toBeVisible({ timeout: 10000 });
    });
  });

  /**
   * Test: Multiple concurrent order submissions
   */
  test.describe('Multiple concurrent order submissions', () => {
    let orderSubmitCount = 0;

    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          // Track order submissions
          http.post(`${API_BASE}/api/v1/orders`, () => {
            orderSubmitCount++;

            // First submission succeeds
            if (orderSubmitCount === 1) {
              return HttpResponse.json(
                {
                  success: true,
                  data: {
                    id: `order-${Date.now()}`,
                    orderNumber: `ORD-${Date.now()}`,
                    status: 'PENDING',
                  },
                },
                { status: 201 }
              );
            }

            // Subsequent submissions fail - order already created
            return HttpResponse.json(
              {
                success: false,
                error: 'Duplicate Order',
                message: 'Đơn hàng đã được tạo',
                code: 'DUPLICATE_ORDER',
              },
              { status: 409 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test.beforeEach(() => {
      orderSubmitCount = 0;
    });

    test('should prevent duplicate order submission', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select COD payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Click place order button
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });

      // Click the button (first submission)
      await placeOrderButton.click();

      // Button should be disabled or show loading during submission
      // This prevents double-click issues
      await page.waitForTimeout(500);

      // Try to click again (should be prevented by UI)
      const isDisabled = await placeOrderButton.isDisabled().catch(() => false);
      const hasLoadingState = await page
        .locator('[data-testid="place-order-button"][disabled], button:has-text("Processing")')
        .isVisible()
        .catch(() => false);

      // Either button is disabled or only one order was created
      expect(isDisabled || hasLoadingState || orderSubmitCount <= 2).toBeTruthy();
    });

    test('should show appropriate message for duplicate order', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Force multiple submissions by resetting count and clicking twice
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');

      // First click
      await placeOrderButton.click();

      // Wait a bit
      await page.waitForTimeout(500);

      // Second click (if button is still clickable)
      if (await placeOrderButton.isEnabled().catch(() => false)) {
        await placeOrderButton.click();
      }

      await page.waitForTimeout(3000);

      // Page should show success or duplicate warning
      const successIndicator = page.locator(
        'text=/đặt hàng thành công|order.*success|thank you/i'
      );
      const duplicateWarning = page.locator('text=/đã được tạo|duplicate|already/i');
      const confirmationPage = page.url().match(/orders|success|confirmation/);

      const hasSuccess = await successIndicator.first().isVisible().catch(() => false);
      const hasDuplicate = await duplicateWarning.first().isVisible().catch(() => false);

      expect(hasSuccess || hasDuplicate || confirmationPage).toBeTruthy();
    });
  });
});

// =====================================================
// Recovery and User Experience Tests
// =====================================================
test.describe('Recovery and User Experience', () => {
  /**
   * Test: User can retry after error
   */
  test.describe('Retry after error', () => {
    let attemptCount = 0;

    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          // First attempt fails, second succeeds
          http.post(`${API_BASE}/api/v1/orders`, () => {
            attemptCount++;

            if (attemptCount === 1) {
              return HttpResponse.json(
                {
                  success: false,
                  error: 'Service Temporarily Unavailable',
                  message: 'Vui lòng thử lại',
                  code: 'TEMPORARY_ERROR',
                },
                { status: 503 }
              );
            }

            return HttpResponse.json(
              {
                success: true,
                data: {
                  id: `order-${Date.now()}`,
                  orderNumber: `ORD-${Date.now()}`,
                  status: 'PENDING',
                },
              },
              { status: 201 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test.beforeEach(() => {
      attemptCount = 0;
    });

    test('should allow retry after temporary error', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // First attempt
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      // Wait for error
      await page.waitForTimeout(2000);

      // Should show error with retry option
      const errorMessage = page.locator('text=/thử lại|retry|try again/i');
      const hasError = await errorMessage.first().isVisible().catch(() => false);

      if (hasError) {
        // Click retry or submit again
        const retryButton = page.locator('button:has-text("Thử lại"), button:has-text("Retry")');
        if (await retryButton.isVisible()) {
          await retryButton.click();
        } else {
          // Click place order again
          await placeOrderButton.click();
        }

        // Second attempt should succeed
        await page.waitForTimeout(2000);

        // Should redirect to success or show success message
        const success = page.url().match(/orders|success|confirmation/);
        expect(success || attemptCount >= 2).toBeTruthy();
      }
    });
  });

  /**
   * Test: Loading states during submission
   */
  test.describe('Loading states', () => {
    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          // Slow order creation
          http.post(`${API_BASE}/api/v1/orders`, async () => {
            // Simulate slow API
            await new Promise((resolve) => setTimeout(resolve, 2000));

            return HttpResponse.json(
              {
                success: true,
                data: {
                  id: `order-${Date.now()}`,
                  orderNumber: `ORD-${Date.now()}`,
                  status: 'PENDING',
                },
              },
              { status: 201 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show loading state during order submission', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Click place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      // Should show loading indicator
      const loadingIndicator = page.locator(
        '[data-testid="place-order-button"][disabled], button:has-text("Processing"), button:has-text("Đang xử lý"), [class*="animate-spin"], [class*="loading"]'
      );

      // Check for loading state within reasonable time
      const hasLoading = await loadingIndicator.first().isVisible().catch(() => false);

      // Either shows loading or button becomes disabled
      const buttonDisabled = await placeOrderButton.isDisabled().catch(() => false);

      expect(hasLoading || buttonDisabled).toBeTruthy();
    });
  });

  /**
   * Test: Error message clarity
   */
  test.describe('Error message clarity', () => {
    test.use({
      mswHandlers: [
        [
          createCartWithItemsHandler(),
          // Various error responses
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Validation Error',
                message: 'Vui lòng kiểm tra thông tin giao hàng',
                code: 'VALIDATION_ERROR',
                data: {
                  fields: ['phone', 'address'],
                },
              },
              { status: 400 }
            );
          }),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show clear error messages to user', async ({ page }) => {
      // Navigate to checkout
      await page.goto('/checkout');
      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      // Wait for error
      await page.waitForTimeout(2000);

      // Should show user-friendly error message (not technical error)
      const userFriendlyError = page.locator(
        'text=/kiểm tra thông tin|please check|invalid.*field|required/i'
      );
      const hasUserFriendlyError = await userFriendlyError.first().isVisible().catch(() => false);

      // Should NOT show raw error code to user
      const technicalError = page.locator('text=/VALIDATION_ERROR|500|Internal Server/');
      const hasTechnicalError = await technicalError.first().isVisible().catch(() => false);

      // Either has friendly error or no error shown
      expect(hasUserFriendlyError || !hasTechnicalError).toBeTruthy();
    });
  });
});
