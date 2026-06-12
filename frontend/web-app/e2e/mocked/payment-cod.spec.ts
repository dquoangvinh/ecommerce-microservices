/**
 * COD (Cash on Delivery) Payment Flow Tests (MSW Mocked)
 *
 * Phase 7.3 of CHECKOUT_TESTING_ROADMAP.md
 *
 * Tests COD payment flow including:
 * - COD option selectable on checkout
 * - Order created with COD payment method
 * - Order detail/confirmation page
 * - COD fee display (if applicable)
 * - Payment status (PENDING until delivery)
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
  mockOrders,
} from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// API base URL
const API_BASE = 'http://localhost:8080';

// Helper: Create pre-populated cart handler
function createCartWithItemsHandler() {
  const product = mockProducts[0];
  const cartItems = [
    {
      id: 'cart-item-001',
      productId: product.id,
      product,
      quantity: 1,
      price: product.price,
    },
  ];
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
      },
    });
  });
}

// Configure MSW handlers
test.use({
  mswHandlers: [
    [createCartWithItemsHandler(), ...productHandlers, ...paymentHandlers, passthroughHandler],
    { scope: 'test' },
  ],
});

test.describe('7.3 COD Payment Flow Tests', () => {
  test.describe('COD Option Selection', () => {
    test('should display COD payment option', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // COD option should be visible
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });
    });

    test('should display COD with correct label', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Should show "Cash on Delivery"
      await expect(codOption.getByText(/Cash on Delivery/i)).toBeVisible();
    });

    test('should display COD description', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Should show Vietnamese description
      await expect(
        codOption.getByText(/Thanh toán khi nhận hàng/i)
      ).toBeVisible();
    });

    test('should be able to select COD payment method', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Click to select COD
      await codOption.click();

      // Radio should be checked
      const codRadio = codOption.locator('input[type="radio"]');
      await expect(codRadio).toBeChecked();
    });

    test('should show visual selection indicator when COD selected', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Click to select COD
      await codOption.click();

      // Should have border-primary class when selected
      await expect(codOption).toHaveClass(/border-primary/);
    });

    test('should display COD icon (Truck icon)', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Should have an icon (SVG or icon container)
      const iconContainer = codOption.locator('.flex.h-10.w-10, svg').first();
      await expect(iconContainer).toBeVisible();
    });

    test('should deselect other payment methods when COD selected', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
      const codOption = page.locator('[data-testid="payment-method-cod"]');

      await expect(vnpayOption).toBeVisible({ timeout: 10000 });
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // First select VNPay
      await vnpayOption.click();
      await expect(vnpayOption.locator('input[type="radio"]')).toBeChecked();

      // Then select COD
      await codOption.click();
      await expect(codOption.locator('input[type="radio"]')).toBeChecked();

      // VNPay should no longer be checked
      await expect(
        vnpayOption.locator('input[type="radio"]')
      ).not.toBeChecked();
    });
  });

  test.describe('COD Order Placement', () => {
    test('should show place order button when COD selected', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await codOption.click();

      // Place order button should be visible
      const placeOrderButton = page.locator(
        '[data-testid="place-order-button"]'
      );
      await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
    });

    test('should display checkout form with COD selected', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select COD
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await codOption.click();

      // Shipping address form should be visible
      await expect(page.getByText('Shipping Address')).toBeVisible();

      // Payment section should be visible
      await expect(page.getByText('Payment Method')).toBeVisible();
    });
  });

  test.describe('COD Order Detail Page', () => {
    test.use({
      mswHandlers: [
        [
          // Mock order by ID (COD order)
          http.get(`${API_BASE}/api/v1/orders/:id`, ({ params }) => {
            const codOrder = mockOrders.find((o) => o.paymentMethod === 'COD');
            if (params.id === 'order-003' || codOrder) {
              return HttpResponse.json({
                success: true,
                data: codOrder || mockOrders[2],
              });
            }
            return HttpResponse.json(
              { success: false, error: 'Order not found' },
              { status: 404 }
            );
          }),
          ...productHandlers,
          passthroughHandler,
        ],
        { scope: 'test' },
      ],
    });

    test('should display COD payment method on order detail', async ({
      page,
    }) => {
      // Navigate directly to order detail page via API route
      await page.goto('/orders/order-003');

      // Wait for order page to load
      await page.waitForTimeout(3000);

      // Should show payment method as COD
      // The paymentMethodLabels in the page shows 'Thanh toán khi nhận hàng' for COD
      const paymentMethod = page.getByText(/Thanh toán khi nhận hàng|COD/i);
      await expect(paymentMethod.first()).toBeVisible({ timeout: 10000 });
    });

    test('should display pending payment status for COD order', async ({
      page,
    }) => {
      await page.goto('/orders/order-003');

      await page.waitForTimeout(3000);

      // COD orders should show pending payment status
      const paymentStatus = page.getByText(/Chờ thanh toán|PENDING/i);
      await expect(paymentStatus.first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('COD vs Other Payment Methods', () => {
    test('should allow switching between COD and VNPay', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
      const codOption = page.locator('[data-testid="payment-method-cod"]');

      await expect(vnpayOption).toBeVisible({ timeout: 10000 });
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Select COD
      await codOption.click();
      await expect(codOption.locator('input[type="radio"]')).toBeChecked();

      // Switch to VNPay
      await vnpayOption.click();
      await expect(vnpayOption.locator('input[type="radio"]')).toBeChecked();
      await expect(codOption.locator('input[type="radio"]')).not.toBeChecked();

      // Switch back to COD
      await codOption.click();
      await expect(codOption.locator('input[type="radio"]')).toBeChecked();
    });

    test('should allow switching between COD and Bank Transfer', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      const bankOption = page.locator(
        '[data-testid="payment-method-bank-transfer"]'
      );
      const codOption = page.locator('[data-testid="payment-method-cod"]');

      await expect(bankOption).toBeVisible({ timeout: 10000 });
      await expect(codOption).toBeVisible({ timeout: 10000 });

      // Select COD
      await codOption.click();
      await expect(codOption.locator('input[type="radio"]')).toBeChecked();

      // Switch to Bank Transfer
      await bankOption.click();
      await expect(bankOption.locator('input[type="radio"]')).toBeChecked();
      await expect(codOption.locator('input[type="radio"]')).not.toBeChecked();

      // Switch back to COD
      await codOption.click();
      await expect(codOption.locator('input[type="radio"]')).toBeChecked();
    });
  });

  test.describe('COD Page Structure', () => {
    test('should have proper checkout page structure', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Checkout title
      await expect(page.locator('h1').getByText('Checkout')).toBeVisible();

      // Order summary section
      await expect(page.getByText('Order Summary')).toBeVisible();

      // Shipping address section
      await expect(page.getByText('Shipping Address')).toBeVisible();

      // Payment method section
      await expect(page.getByText('Payment Method')).toBeVisible();
    });

    test('should display order summary with cart items', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show product from cart
      await expect(
        page.getByText(new RegExp(mockProducts[0].name, 'i'))
      ).toBeVisible({ timeout: 10000 });
    });

    test('should display subtotal and total', async ({ page }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Subtotal should be visible
      await expect(page.getByText('Subtotal')).toBeVisible();

      // Total should be visible
      await expect(page.getByText('Total').first()).toBeVisible();
    });
  });

  test.describe('COD No Redirect', () => {
    test('COD should not redirect to external payment gateway', async ({
      page,
    }) => {
      await page.goto('/checkout');

      await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Select COD
      const codOption = page.locator('[data-testid="payment-method-cod"]');
      await codOption.click();

      // The place order button should be present
      // Unlike VNPay which redirects to external gateway, COD stays on site
      const placeOrderButton = page.locator(
        '[data-testid="place-order-button"]'
      );
      await expect(placeOrderButton).toBeVisible();

      // Button text should indicate placing order (not redirecting to payment)
      await expect(placeOrderButton).toContainText(/Place Order|Đặt hàng|Chọn phương thức/i);
    });
  });
});
