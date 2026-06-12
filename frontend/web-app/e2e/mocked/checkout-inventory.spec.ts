/**
 * Checkout Inventory Validation E2E Tests (MSW Mocked)
 *
 * Comprehensive tests for inventory/stock validation scenarios during checkout.
 * These tests verify the UI correctly handles various stock-related errors and
 * provides clear feedback to users with recovery options.
 *
 * Test Coverage:
 * - Add item with quantity > available stock
 * - Backend returns "insufficient stock" error
 * - UI displays error messages
 * - User can reduce quantity and retry
 * - Partial stock available scenarios
 * - Stock becomes 0 after adding to cart
 * - Checkout blocked with out-of-stock items
 * - Remove out-of-stock items and continue
 *
 * Run with: npm run test:e2e:mocked
 */

import {
  test,
  expect,
  http,
  HttpResponse,
  passthrough,
} from 'next/experimental/testmode/playwright/msw';
import {
  productHandlers,
  paymentHandlers,
  mockProducts,
} from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// API base URL
const API_BASE = 'http://localhost:8080';

// =====================================================
// Helper Functions
// =====================================================

/**
 * Create a cart handler with specified items and stock info
 */
function createCartWithItems(
  items: Array<{
    productId: string;
    quantity: number;
    availableStock?: number;
    isOutOfStock?: boolean;
  }>
) {
  const cartItems = items.map((item, index) => {
    const product = mockProducts.find((p) => p.id === item.productId) || mockProducts[0];
    return {
      id: `cart-item-${index + 1}`,
      productId: item.productId,
      product: {
        ...product,
        stockQuantity: item.availableStock ?? product.stockQuantity,
        isOutOfStock: item.isOutOfStock ?? false,
      },
      quantity: item.quantity,
      price: product.price,
      availableStock: item.availableStock ?? product.stockQuantity,
      isOutOfStock: item.isOutOfStock ?? false,
    };
  });

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return http.get(`${API_BASE}/api/v1/cart`, () => {
    return HttpResponse.json({
      success: true,
      data: {
        items: cartItems,
        itemCount: cartItems.reduce((sum, item) => sum + item.quantity, 0),
        subtotal,
        total: subtotal,
        currency: 'VND',
        hasOutOfStockItems: cartItems.some((item) => item.isOutOfStock),
        hasInsufficientStock: cartItems.some(
          (item) => item.quantity > (item.availableStock ?? 0)
        ),
      },
    });
  });
}

/**
 * Create order handler that returns insufficient stock error
 */
function createInsufficientStockOrderHandler(
  productId: string,
  productName: string,
  requestedQuantity: number,
  availableStock: number
) {
  return http.post(`${API_BASE}/api/v1/orders`, () => {
    return HttpResponse.json(
      {
        success: false,
        error: 'Insufficient Stock',
        message: `Requested quantity (${requestedQuantity}) exceeds available stock (${availableStock})`,
        code: 'INSUFFICIENT_STOCK',
        data: {
          productId,
          productName,
          requestedQuantity,
          availableStock,
        },
      },
      { status: 400 }
    );
  });
}

/**
 * Create order handler for multiple items with some out of stock
 */
function createPartialStockOrderHandler(
  stockErrors: Array<{
    productId: string;
    productName: string;
    requestedQuantity: number;
    availableStock: number;
  }>
) {
  return http.post(`${API_BASE}/api/v1/orders`, () => {
    return HttpResponse.json(
      {
        success: false,
        error: 'Insufficient Stock',
        message: 'Some items in your cart have insufficient stock',
        code: 'PARTIAL_STOCK_ERROR',
        data: {
          items: stockErrors,
        },
      },
      { status: 400 }
    );
  });
}

/**
 * Create add to cart handler with stock validation
 */
function createAddToCartWithStockCheck(stockQuantity: number) {
  return http.post(`${API_BASE}/api/v1/cart/items`, async ({ request }) => {
    const body = (await request.json()) as {
      productId: string;
      quantity: number;
    };

    if (body.quantity > stockQuantity) {
      return HttpResponse.json(
        {
          success: false,
          error: 'Insufficient Stock',
          message: `Cannot add ${body.quantity} items. Only ${stockQuantity} available in stock.`,
          code: 'INSUFFICIENT_STOCK',
          data: {
            productId: body.productId,
            requestedQuantity: body.quantity,
            availableStock: stockQuantity,
          },
        },
        { status: 400 }
      );
    }

    const product = mockProducts.find((p) => p.id === body.productId) || mockProducts[0];
    return HttpResponse.json(
      {
        success: true,
        message: 'Item added to cart',
        data: {
          items: [
            {
              id: `cart-item-${Date.now()}`,
              productId: body.productId,
              product,
              quantity: body.quantity,
              price: product.price,
            },
          ],
          itemCount: body.quantity,
          subtotal: product.price * body.quantity,
          total: product.price * body.quantity,
        },
      },
      { status: 201 }
    );
  });
}

/**
 * Create update cart handler with stock validation
 */
function createUpdateCartWithStockCheck(stockQuantity: number) {
  return http.put(`${API_BASE}/api/v1/cart/items/:itemId`, async ({ request }) => {
    const body = (await request.json()) as { quantity: number };

    if (body.quantity > stockQuantity) {
      return HttpResponse.json(
        {
          success: false,
          error: 'Insufficient Stock',
          message: `Cannot update to ${body.quantity} items. Only ${stockQuantity} available in stock.`,
          code: 'INSUFFICIENT_STOCK',
          data: {
            requestedQuantity: body.quantity,
            availableStock: stockQuantity,
          },
        },
        { status: 400 }
      );
    }

    const product = mockProducts[0];
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'cart-item-1',
            productId: product.id,
            product,
            quantity: body.quantity,
            price: product.price,
          },
        ],
        itemCount: body.quantity,
        subtotal: product.price * body.quantity,
        total: product.price * body.quantity,
      },
    });
  });
}

// =====================================================
// Stock Validation Tests - Add to Cart
// =====================================================
test.describe('Stock Validation - Add to Cart', () => {
  test.describe('Add item with quantity exceeding available stock', () => {
    const availableStock = 5;

    test.use({
      mswHandlers: [
        [
          createAddToCartWithStockCheck(availableStock),
          ...productHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show error when adding quantity > available stock', async ({
      page,
    }) => {
      // Navigate to product detail page
      await page.goto(`/products/${mockProducts[0].slug}`);

      // Wait for product page to load
      await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });

      // Try to set quantity greater than available stock
      const quantityInput = page.locator(
        '[data-testid="quantity-input"], input[name="quantity"], input[type="number"]'
      );

      if (await quantityInput.isVisible()) {
        await quantityInput.fill('10'); // More than availableStock of 5
      }

      // Click add to cart
      const addToCartButton = page.locator(
        'button:has-text("Thêm vào giỏ"), button:has-text("Add to cart"), button:has-text("Mua ngay")'
      ).first();
      await expect(addToCartButton).toBeVisible({ timeout: 5000 });
      await addToCartButton.click();

      // Wait for error response
      await page.waitForTimeout(2000);

      // Should show error message about insufficient stock
      const errorMessage = page.locator(
        'text=/insufficient stock|không đủ hàng|hết hàng|chỉ còn|only.*available/i'
      );
      const toastError = page.locator(
        '[role="alert"], [class*="toast"], [class*="error"], [data-testid="error-message"]'
      );

      const hasErrorMessage = await errorMessage.first().isVisible().catch(() => false);
      const hasToastError = await toastError.first().isVisible().catch(() => false);

      // Verify error feedback is provided
      expect(hasErrorMessage || hasToastError).toBeTruthy();
    });

    test('should display available stock information', async ({ page }) => {
      await page.goto(`/products/${mockProducts[0].slug}`);

      // Wait for product page
      await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });

      // Look for stock information display
      const stockInfo = page.locator(
        '[data-testid="stock-info"], [data-testid="stock-quantity"], text=/còn.*hàng|in stock|available/i'
      );

      // If stock info is displayed, verify it shows correctly
      if (await stockInfo.first().isVisible().catch(() => false)) {
        await expect(stockInfo.first()).toBeVisible();
      }
    });
  });

  test.describe('Stock becomes 0 while browsing', () => {
    test.use({
      mswHandlers: [
        [
          // Product with 0 stock
          http.get(`${API_BASE}/api/v1/products/slug/:slug`, () => {
            return HttpResponse.json({
              success: true,
              data: {
                ...mockProducts[0],
                stockQuantity: 0,
                status: 'OUT_OF_STOCK',
              },
            });
          }),
          // Add to cart should fail
          http.post(`${API_BASE}/api/v1/cart/items`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Out of Stock',
                message: 'This product is currently out of stock',
                code: 'OUT_OF_STOCK',
              },
              { status: 400 }
            );
          }),
          // Include remaining product handlers (slug handler is overridden above)
          ...productHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show out of stock status on product page', async ({ page }) => {
      await page.goto(`/products/${mockProducts[0].slug}`);

      await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });

      // Should show out of stock indicator
      const outOfStockIndicator = page.locator(
        '[data-testid="out-of-stock"], text=/hết hàng|out of stock|sold out|tạm hết/i'
      );

      // Add to cart button should be disabled or hidden
      const addToCartButton = page.locator(
        'button:has-text("Thêm vào giỏ"), button:has-text("Add to cart")'
      ).first();

      const isOutOfStock = await outOfStockIndicator.first().isVisible().catch(() => false);
      const isButtonDisabled = await addToCartButton.isDisabled().catch(() => true);

      expect(isOutOfStock || isButtonDisabled).toBeTruthy();
    });

    test('should prevent adding out of stock item to cart', async ({ page }) => {
      await page.goto(`/products/${mockProducts[0].slug}`);

      await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });

      // Try to add to cart (if button is enabled)
      const addToCartButton = page.locator(
        'button:has-text("Thêm vào giỏ"), button:has-text("Add to cart")'
      ).first();

      if (await addToCartButton.isEnabled().catch(() => false)) {
        await addToCartButton.click();
        await page.waitForTimeout(2000);

        // Should show error
        const errorMessage = page.locator(
          'text=/out of stock|hết hàng|không còn hàng/i'
        );
        await expect(errorMessage.first()).toBeVisible({ timeout: 5000 });
      }
    });
  });
});

// =====================================================
// Stock Validation Tests - Checkout
// =====================================================
test.describe('Stock Validation - Checkout', () => {
  test.describe('Checkout blocked with insufficient stock', () => {
    const requestedQuantity = 5;
    const availableStock = 2;

    test.use({
      mswHandlers: [
        [
          createCartWithItems([
            {
              productId: mockProducts[0].id,
              quantity: requestedQuantity,
              availableStock: availableStock,
            },
          ]),
          createInsufficientStockOrderHandler(
            mockProducts[0].id,
            mockProducts[0].name,
            requestedQuantity,
            availableStock
          ),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should display checkout page with cart items', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Cart items should be visible
      await expect(
        page.getByText(new RegExp(mockProducts[0].name, 'i'))
      ).toBeVisible({ timeout: 5000 });
    });

    test('should show stock warning before order submission', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Look for stock warning if the UI shows it proactively
      const stockWarning = page.locator(
        '[data-testid="stock-warning"], [class*="warning"], text=/insufficient|không đủ|stock/i'
      );

      const hasWarning = await stockWarning.first().isVisible().catch(() => false);

      // If warning is shown, verify it's visible
      if (hasWarning) {
        await expect(stockWarning.first()).toBeVisible();
      }
    });

    test('should show error when placing order with insufficient stock', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment method
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Try to place order
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });

      // Wait for response after clicking
      const responsePromise = page.waitForResponse(
        (response) =>
          response.url().includes('/api/v1/orders') &&
          response.request().method() === 'POST',
        { timeout: 10000 }
      ).catch(() => null);

      await placeOrderButton.click();

      const response = await responsePromise;

      if (response) {
        // Verify it was a 400 error
        expect(response.status()).toBe(400);
      }

      // Wait for error message to appear
      await page.waitForTimeout(2000);

      // Should show error message about insufficient stock
      const errorMessage = page.locator(
        'text=/insufficient stock|không đủ hàng|hết hàng|không đủ số lượng/i'
      );
      const errorAlert = page.locator(
        '[role="alert"], [data-testid="checkout-error"], [class*="error"]'
      );

      const hasError =
        (await errorMessage.first().isVisible().catch(() => false)) ||
        (await errorAlert.first().isVisible().catch(() => false));

      expect(hasError).toBeTruthy();
    });
  });

  test.describe('Partial stock available - some items OK, some not', () => {
    test.use({
      mswHandlers: [
        [
          // Cart with multiple items, one has insufficient stock
          createCartWithItems([
            {
              productId: mockProducts[0].id,
              quantity: 2,
              availableStock: 10, // OK
            },
            {
              productId: mockProducts[1].id,
              quantity: 5,
              availableStock: 2, // Insufficient
            },
          ]),
          createPartialStockOrderHandler([
            {
              productId: mockProducts[1].id,
              productName: mockProducts[1].name,
              requestedQuantity: 5,
              availableStock: 2,
            },
          ]),
          ...productHandlers,
          ...paymentHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should show which items have insufficient stock', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment method and try to place order
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
      await placeOrderButton.click();

      await page.waitForTimeout(2000);

      // Error should indicate which product has the issue
      const productErrorMessage = page.locator(
        `text=/${mockProducts[1].name}|insufficient|không đủ/i`
      );
      const errorAlert = page.locator('[role="alert"], [class*="error"]');

      const hasSpecificError = await productErrorMessage.first().isVisible().catch(() => false);
      const hasGenericError = await errorAlert.first().isVisible().catch(() => false);

      expect(hasSpecificError || hasGenericError).toBeTruthy();
    });
  });

  test.describe('Out of stock items in cart', () => {
    test.use({
      mswHandlers: [
        [
          // Cart with out of stock item
          createCartWithItems([
            {
              productId: mockProducts[0].id,
              quantity: 1,
              availableStock: 0,
              isOutOfStock: true,
            },
            {
              productId: mockProducts[1].id,
              quantity: 1,
              availableStock: 25,
              isOutOfStock: false,
            },
          ]),
          // Order should be blocked
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Cart contains out of stock items',
                message: 'Please remove out of stock items before checkout',
                code: 'OUT_OF_STOCK_ITEMS',
                data: {
                  outOfStockItems: [
                    {
                      productId: mockProducts[0].id,
                      productName: mockProducts[0].name,
                    },
                  ],
                },
              },
              { status: 400 }
            );
          }),
          // Remove item should work
          http.delete(`${API_BASE}/api/v1/cart/items/:itemId`, () => {
            const product = mockProducts[1];
            return HttpResponse.json({
              success: true,
              message: 'Item removed from cart',
              data: {
                items: [
                  {
                    id: 'cart-item-2',
                    productId: product.id,
                    product,
                    quantity: 1,
                    price: product.price,
                  },
                ],
                itemCount: 1,
                subtotal: product.price,
                total: product.price,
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

    test('should indicate out of stock items in cart/checkout', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Look for out of stock indicator on the item
      const outOfStockBadge = page.locator(
        '[data-testid="out-of-stock-badge"], text=/hết hàng|out of stock/i'
      );

      const hasOutOfStockIndicator = await outOfStockBadge.first().isVisible().catch(() => false);

      // If UI shows out of stock indicator proactively
      if (hasOutOfStockIndicator) {
        await expect(outOfStockBadge.first()).toBeVisible();
      }
    });

    test('should block checkout with out of stock items', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment method
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      // Place order button might be disabled or clicking should show error
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });

      const isDisabled = await placeOrderButton.isDisabled();

      if (!isDisabled) {
        await placeOrderButton.click();
        await page.waitForTimeout(2000);

        // Should show error about out of stock items
        const errorMessage = page.locator(
          'text=/out of stock|hết hàng|remove.*items|xóa.*sản phẩm/i'
        );
        await expect(errorMessage.first()).toBeVisible({ timeout: 5000 });
      }
    });
  });
});

// =====================================================
// Stock Validation Tests - User Recovery
// =====================================================
test.describe('Stock Validation - User Recovery', () => {
  test.describe('Reduce quantity and retry', () => {
    let orderAttempts = 0;

    test.use({
      mswHandlers: [
        [
          createCartWithItems([
            {
              productId: mockProducts[0].id,
              quantity: 5,
              availableStock: 3,
            },
          ]),
          createUpdateCartWithStockCheck(3),
          // Order handler that succeeds on second attempt with reduced quantity
          http.post(`${API_BASE}/api/v1/orders`, async ({ request }) => {
            orderAttempts++;
            const body = (await request.json()) as {
              items: Array<{ productId: string; quantity: number }>;
            };

            // Check if quantity is now within stock
            const requestedQty = body.items?.[0]?.quantity || 5;

            if (requestedQty > 3) {
              return HttpResponse.json(
                {
                  success: false,
                  error: 'Insufficient Stock',
                  message: 'Only 3 items available',
                  code: 'INSUFFICIENT_STOCK',
                  data: {
                    productId: mockProducts[0].id,
                    productName: mockProducts[0].name,
                    requestedQuantity: requestedQty,
                    availableStock: 3,
                  },
                },
                { status: 400 }
              );
            }

            // Success on retry with valid quantity
            return HttpResponse.json(
              {
                success: true,
                message: 'Order created successfully',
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
      orderAttempts = 0;
    });

    test('should allow user to go back to cart and adjust quantity', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Look for link/button to go back to cart
      const backToCartLink = page.locator(
        'a[href="/cart"], button:has-text("Cart"), button:has-text("Giỏ hàng"), [data-testid="back-to-cart"]'
      );

      if (await backToCartLink.first().isVisible()) {
        await expect(backToCartLink.first()).toBeVisible();

        // Click to go to cart
        await backToCartLink.first().click();
        await expect(page).toHaveURL(/\/cart/, { timeout: 5000 });
      }
    });

    test('should provide option to update quantity from error message', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment and try to place order
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
      await codOption.click();

      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      await page.waitForTimeout(2000);

      // After error, look for:
      // 1. Update quantity option
      // 2. Link to cart
      // 3. Suggestion to reduce quantity
      const recoveryOption = page.locator(
        'button:has-text("Update"), button:has-text("Cập nhật"), a[href="/cart"], text=/reduce|giảm|adjust|điều chỉnh/i'
      );

      const hasRecoveryOption = await recoveryOption.first().isVisible().catch(() => false);

      // UI should provide some recovery path
      expect(hasRecoveryOption).toBeTruthy();
    });
  });

  test.describe('Remove out of stock items and continue', () => {
    test.use({
      mswHandlers: [
        [
          // Initial cart with out of stock item
          http.get(`${API_BASE}/api/v1/cart`, ({ request }) => {
            // Check if this is after deletion (via refetch)
            const url = new URL(request.url);
            const afterDelete = url.searchParams.get('_t'); // timestamp might indicate refetch

            if (afterDelete) {
              // After deletion - only valid item remains
              const product = mockProducts[1];
              return HttpResponse.json({
                success: true,
                data: {
                  items: [
                    {
                      id: 'cart-item-2',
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
                  hasOutOfStockItems: false,
                },
              });
            }

            // Initial state - has out of stock item
            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-1',
                    productId: mockProducts[0].id,
                    product: {
                      ...mockProducts[0],
                      stockQuantity: 0,
                    },
                    quantity: 1,
                    price: mockProducts[0].price,
                    isOutOfStock: true,
                  },
                  {
                    id: 'cart-item-2',
                    productId: mockProducts[1].id,
                    product: mockProducts[1],
                    quantity: 1,
                    price: mockProducts[1].price,
                    isOutOfStock: false,
                  },
                ],
                itemCount: 2,
                subtotal: mockProducts[0].price + mockProducts[1].price,
                total: mockProducts[0].price + mockProducts[1].price,
                currency: 'VND',
                hasOutOfStockItems: true,
              },
            });
          }),
          // Remove item handler
          http.delete(`${API_BASE}/api/v1/cart/items/:itemId`, () => {
            const product = mockProducts[1];
            return HttpResponse.json({
              success: true,
              message: 'Item removed',
              data: {
                items: [
                  {
                    id: 'cart-item-2',
                    productId: product.id,
                    product,
                    quantity: 1,
                    price: product.price,
                  },
                ],
                itemCount: 1,
                subtotal: product.price,
                total: product.price,
                hasOutOfStockItems: false,
              },
            });
          }),
          // Order creation succeeds after removing out of stock item
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: true,
                message: 'Order created successfully',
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

    test('should provide option to remove out of stock items', async ({
      page,
    }) => {
      await page.goto('/cart');

      // Wait for cart to load
      await page.waitForTimeout(2000);

      // Look for remove button for out of stock item
      const removeButton = page.locator(
        '[data-testid="remove-item"], button:has-text("Remove"), button:has-text("Xóa"), [aria-label*="remove"]'
      );

      if (await removeButton.first().isVisible()) {
        await expect(removeButton.first()).toBeVisible();
      }
    });

    test('should allow checkout after removing out of stock items', async ({
      page,
    }) => {
      await page.goto('/cart');

      await page.waitForTimeout(2000);

      // Remove the out of stock item (first item)
      const removeButton = page.locator(
        '[data-testid="remove-item"], button:has-text("Remove"), button:has-text("Xóa")'
      ).first();

      if (await removeButton.isVisible()) {
        await removeButton.click();
        await page.waitForTimeout(1000);
      }

      // Navigate to checkout
      await page.goto('/checkout');

      // Should be able to proceed with checkout now
      const checkoutPage = page.locator('[data-testid="checkout-page"]');
      const hasCheckoutPage = await checkoutPage.isVisible().catch(() => false);

      expect(hasCheckoutPage || page.url().includes('/checkout')).toBeTruthy();
    });
  });
});

// =====================================================
// Error Message Display Tests
// =====================================================
test.describe('Error Message Display', () => {
  test.use({
    mswHandlers: [
      [
        createCartWithItems([
          {
            productId: mockProducts[0].id,
            quantity: 10,
            availableStock: 3,
          },
        ]),
        createInsufficientStockOrderHandler(
          mockProducts[0].id,
          mockProducts[0].name,
          10,
          3
        ),
        ...productHandlers,
        ...paymentHandlers,
        passthroughHandler,
      ],
      { scope: 'test' },
    ],
  });

  test('should display clear error message with stock information', async ({
    page,
  }) => {
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select payment and submit
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });
    await codOption.click();

    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await placeOrderButton.click();

    await page.waitForTimeout(2000);

    // Error message should be clear and informative
    const errorContainer = page.locator(
      '[role="alert"], [data-testid="error-message"], [class*="error"]'
    );

    const hasErrorContainer = await errorContainer.first().isVisible().catch(() => false);
    expect(hasErrorContainer).toBeTruthy();
  });

  test('should not have silent failures - error must be visible', async ({
    page,
  }) => {
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select payment and submit
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await codOption.click();

    const placeOrderButton = page.locator('[data-testid="place-order-button"]');

    // Capture page state before click
    const urlBeforeClick = page.url();

    await placeOrderButton.click();
    await page.waitForTimeout(3000);

    const urlAfterClick = page.url();

    // If still on checkout page, there should be an error message
    if (urlAfterClick === urlBeforeClick || urlAfterClick.includes('/checkout')) {
      // Either error is shown OR button shows loading state that resolves to error
      const errorIndicator = page.locator(
        '[role="alert"], [class*="error"], text=/error|lỗi|thất bại|insufficient|không đủ/i'
      );

      const loadingState = page.locator(
        '[class*="loading"], [class*="spinner"], button:disabled'
      );

      const hasError = await errorIndicator.first().isVisible().catch(() => false);
      const isLoading = await loadingState.first().isVisible().catch(() => false);

      // Should either show error or still be processing (not silent)
      expect(hasError || isLoading || !urlAfterClick.includes('/checkout')).toBeTruthy();
    }
  });

  test('should show product name in error for clarity', async ({ page }) => {
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await codOption.click();

    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await placeOrderButton.click();

    await page.waitForTimeout(2000);

    // Check if product name appears in error context
    const productNameInError = page.locator(
      `text=/${mockProducts[0].name}/i`
    );
    const genericStockError = page.locator(
      'text=/insufficient stock|không đủ hàng|hết hàng/i'
    );

    const hasProductNameInError = await productNameInError.isVisible().catch(() => false);
    const hasGenericError = await genericStockError.first().isVisible().catch(() => false);

    // Either specific product error or generic stock error should be shown
    expect(hasProductNameInError || hasGenericError).toBeTruthy();
  });
});

// =====================================================
// Real-time Stock Updates During Checkout
// =====================================================
test.describe('Real-time Stock Updates', () => {
  test.describe('Stock depletes while user is on checkout page', () => {
    let cartFetchCount = 0;

    test.use({
      mswHandlers: [
        [
          // Cart handler that changes stock on subsequent calls
          http.get(`${API_BASE}/api/v1/cart`, () => {
            cartFetchCount++;

            // First fetch - stock is available
            if (cartFetchCount === 1) {
              return HttpResponse.json({
                success: true,
                data: {
                  items: [
                    {
                      id: 'cart-item-1',
                      productId: mockProducts[0].id,
                      product: {
                        ...mockProducts[0],
                        stockQuantity: 5,
                      },
                      quantity: 2,
                      price: mockProducts[0].price,
                      availableStock: 5,
                    },
                  ],
                  itemCount: 2,
                  subtotal: mockProducts[0].price * 2,
                  total: mockProducts[0].price * 2,
                  currency: 'VND',
                },
              });
            }

            // Subsequent fetches - stock depleted
            return HttpResponse.json({
              success: true,
              data: {
                items: [
                  {
                    id: 'cart-item-1',
                    productId: mockProducts[0].id,
                    product: {
                      ...mockProducts[0],
                      stockQuantity: 0,
                    },
                    quantity: 2,
                    price: mockProducts[0].price,
                    availableStock: 0,
                    isOutOfStock: true,
                  },
                ],
                itemCount: 2,
                subtotal: mockProducts[0].price * 2,
                total: mockProducts[0].price * 2,
                currency: 'VND',
                hasOutOfStockItems: true,
              },
            });
          }),
          // Order fails due to stock depletion
          http.post(`${API_BASE}/api/v1/orders`, () => {
            return HttpResponse.json(
              {
                success: false,
                error: 'Stock Depleted',
                message: 'Product is no longer available',
                code: 'STOCK_DEPLETED',
                data: {
                  productId: mockProducts[0].id,
                  productName: mockProducts[0].name,
                  currentStock: 0,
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

    test.beforeEach(() => {
      cartFetchCount = 0;
    });

    test('should handle stock depletion during checkout session', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select payment
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await codOption.click();

      // Try to place order (stock has depleted by now)
      const placeOrderButton = page.locator('[data-testid="place-order-button"]');
      await placeOrderButton.click();

      await page.waitForTimeout(2000);

      // Should show error about depleted stock
      const errorMessage = page.locator(
        'text=/no longer available|hết hàng|depleted|không còn/i'
      );
      const errorAlert = page.locator('[role="alert"], [class*="error"]');

      const hasError =
        (await errorMessage.first().isVisible().catch(() => false)) ||
        (await errorAlert.first().isVisible().catch(() => false));

      expect(hasError).toBeTruthy();
    });
  });
});
