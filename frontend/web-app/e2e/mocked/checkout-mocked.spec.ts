/**
 * Checkout Page Tests (MSW Mocked)
 *
 * These tests verify checkout functionality using mocked API responses.
 * No backend required - all API calls are intercepted by MSW.
 *
 * Converted from: e2e/payment.spec.ts -> Checkout Flow tests, COD Payment Flow tests
 *
 * See: docs/E2E_TESTING_ROADMAP.md - Phase 2
 */

import {
  test,
  expect,
  http,
  HttpResponse,
  passthrough,
} from 'next/experimental/testmode/playwright/msw';
import {
  cartHandlers,
  paymentHandlers,
  productHandlers,
  mockProducts,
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

// Configure MSW handlers for all tests in this file
test.use({
  mswHandlers: [
    [
      createCartWithItemsHandler(),
      ...paymentHandlers,
      ...productHandlers,
      ...cartHandlers.filter((h) => h !== cartHandlers[0]), // Exclude default cart handler
      passthroughHandler,
    ],
    { scope: 'test' },
  ],
});

test.describe('Checkout Flow (MSW Mocked)', () => {
  test('should access checkout page with cart items', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page to load
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Verify we're on checkout URL
    await expect(page).toHaveURL(/\/checkout/);
  });

  test('should display payment methods section', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Payment methods section should be visible
    const paymentSection = page.locator('[data-testid*="payment"]').first();
    await expect(paymentSection).toBeVisible({ timeout: 10000 });
  });

  test('should display VNPay payment option', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // VNPay option should be visible
    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    await expect(vnpayOption).toBeVisible({ timeout: 10000 });

    // Verify VNPay label exists
    await expect(vnpayOption.getByText(/VNPay/i)).toBeVisible();
  });

  test('should display Bank Transfer option', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Bank Transfer option should be visible
    const bankOption = page.locator(
      '[data-testid="payment-method-bank-transfer"]'
    );
    await expect(bankOption).toBeVisible({ timeout: 10000 });

    // Verify Bank Transfer label exists
    await expect(
      bankOption.getByText(/Chuyển khoản|Bank Transfer/i)
    ).toBeVisible();
  });

  test('should display COD payment option', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // COD option should be visible
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Verify COD label exists
    await expect(
      codOption.getByText(/Cash on Delivery|COD|Thanh toán khi nhận/i)
    ).toBeVisible();
  });

  test('should be able to select different payment methods', async ({
    page,
  }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Get all payment method options
    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    const bankOption = page.locator(
      '[data-testid="payment-method-bank-transfer"]'
    );
    const codOption = page.locator('[data-testid="payment-method-cod"]');

    // Wait for all options to be visible
    await expect(vnpayOption).toBeVisible({ timeout: 10000 });
    await expect(bankOption).toBeVisible({ timeout: 10000 });
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Select COD
    await codOption.click();
    await expect(codOption.locator('input[type="radio"]')).toBeChecked();

    // Select VNPay
    await vnpayOption.click();
    await expect(vnpayOption.locator('input[type="radio"]')).toBeChecked();
    await expect(codOption.locator('input[type="radio"]')).not.toBeChecked();

    // Select Bank Transfer
    await bankOption.click();
    await expect(bankOption.locator('input[type="radio"]')).toBeChecked();
    await expect(vnpayOption.locator('input[type="radio"]')).not.toBeChecked();

    // Select back to COD
    await codOption.click();
    await expect(codOption.locator('input[type="radio"]')).toBeChecked();
    await expect(bankOption.locator('input[type="radio"]')).not.toBeChecked();
  });

  test('should display order summary with cart items', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Order summary should show product from cart
    // The mock cart has the first product (Laptop Gaming)
    await expect(
      page.getByText(new RegExp(mockProducts[0].name, 'i'))
    ).toBeVisible({ timeout: 10000 });
  });
});

test.describe('COD Payment Flow (MSW Mocked)', () => {
  test('should display COD option with correct description', async ({
    page,
  }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // COD option should be visible
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Check for COD description
    await expect(
      codOption.getByText(/Thanh toán khi nhận hàng/i)
    ).toBeVisible();

    // Check for Cash on Delivery label
    await expect(codOption.getByText(/Cash on Delivery/i)).toBeVisible();
  });

  test('should show COD icon container', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // COD option should have icon
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Icon container should be visible (Truck icon for COD)
    const iconContainer = codOption.locator('svg, .flex.h-10.w-10');
    await expect(iconContainer.first()).toBeVisible();
  });

  test('should select COD and verify selection state', async ({ page }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select COD payment method
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });
    await codOption.click();

    // Verify COD is selected (radio checked)
    const codRadio = codOption.locator('input[type="radio"]');
    await expect(codRadio).toBeChecked();
  });

  test('should have place order button visible with COD selected', async ({
    page,
  }) => {
    await page.goto('/checkout');

    // Wait for checkout page
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select COD
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await codOption.click();

    // Place order button should be present
    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Empty Cart Checkout (MSW Mocked)', () => {
  test.use({
    mswHandlers: [
      [
        createEmptyCartHandler(),
        ...paymentHandlers,
        ...productHandlers,
        passthroughHandler,
      ],
      { scope: 'test' },
    ],
  });

  test('should redirect to cart when checkout with empty cart', async ({
    page,
  }) => {
    await page.goto('/checkout');

    // Should redirect to /cart when cart is empty
    // The checkout page checks isEmpty and calls router.push('/cart')
    await expect(page).toHaveURL(/\/cart/, { timeout: 10000 });

    // Should show empty cart state
    const cartEmpty = page.locator(
      '[data-testid="cart-empty"], text=/giỏ hàng trống|chưa có sản phẩm|no items/i'
    );
    await expect(cartEmpty.first()).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Payment Callbacks (MSW Mocked)', () => {
  test('VNPay success callback should show success message', async ({
    page,
  }) => {
    await page.goto(
      '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=TEST123&vnp_Amount=10000000'
    );

    // Callback page should load
    const callbackPage = page.locator('[data-testid="vnpay-callback-page"]');
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Success message should be shown
    const successContent = page
      .locator('text=/thành công|success|hoàn tất|completed/i')
      .first();
    await expect(successContent).toBeVisible({ timeout: 5000 });
  });

  test('VNPay failure callback should show error message', async ({ page }) => {
    await page.goto(
      '/payment/vnpay/callback?vnp_ResponseCode=24&vnp_TxnRef=TEST123'
    );

    // Callback page should load
    const callbackPage = page.locator('[data-testid="vnpay-callback-page"]');
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Cancel/error message should be shown
    const errorContent = page
      .locator('text=/hủy|cancelled|thất bại|fail|error/i')
      .first();
    await expect(errorContent).toBeVisible({ timeout: 5000 });
  });

  test('Bank Transfer success callback should show success message', async ({
    page,
  }) => {
    await page.goto(
      '/payment/bank-transfer/callback?status=completed&transactionId=BT1234567890&amount=500000'
    );

    // Callback page should load
    const callbackPage = page.locator(
      '[data-testid="bank-transfer-callback-page"]'
    );
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Success message should be shown
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toBeVisible({ timeout: 5000 });
    await expect(statusTitle).toContainText(/Chuyển khoản thành công/);
  });

  test('Bank Transfer pending callback should show pending message', async ({
    page,
  }) => {
    await page.goto(
      '/payment/bank-transfer/callback?status=pending&transactionId=BT1234567891&transferCode=DH123ABC456&amount=750000'
    );

    // Callback page should load
    const callbackPage = page.locator(
      '[data-testid="bank-transfer-callback-page"]'
    );
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Pending message should be shown
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toBeVisible({ timeout: 5000 });
    await expect(statusTitle).toContainText(/Đang chờ xác nhận chuyển khoản/);

    // Transfer code should be displayed
    const transferCode = page.locator('[data-testid="transfer-code"]');
    await expect(transferCode).toBeVisible();
    await expect(transferCode).toHaveText('DH123ABC456');
  });

  test('Bank Transfer failed callback should show error message', async ({
    page,
  }) => {
    await page.goto(
      '/payment/bank-transfer/callback?status=failed&transactionId=BT1234567892'
    );

    // Callback page should load
    const callbackPage = page.locator(
      '[data-testid="bank-transfer-callback-page"]'
    );
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Error message should be shown
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toBeVisible({ timeout: 5000 });
    await expect(statusTitle).toContainText(/Chuyển khoản thất bại/);

    // Retry link should exist
    const retryLink = page.locator('[data-testid="retry-checkout-link"]');
    await expect(retryLink).toBeVisible();
    await expect(retryLink).toHaveAttribute('href', '/checkout');
  });
});

test.describe('Payment Error Handling (MSW Mocked)', () => {
  test('should handle VNPay callback with missing parameters', async ({
    page,
  }) => {
    // Navigate to VNPay callback with NO parameters
    await page.goto('/payment/vnpay/callback');

    // Callback page should still load
    const callbackPage = page.locator('[data-testid="vnpay-callback-page"]');
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Should show pending/processing state when no response code
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toBeVisible({ timeout: 5000 });
    await expect(statusTitle).toContainText(/Đang xử lý thanh toán/);
  });

  test('should handle VNPay callback with invalid response code', async ({
    page,
  }) => {
    // Navigate to VNPay callback with invalid/unknown response code
    await page.goto(
      '/payment/vnpay/callback?vnp_ResponseCode=99&vnp_TxnRef=INVALID123'
    );

    // Callback page should load
    const callbackPage = page.locator('[data-testid="vnpay-callback-page"]');
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Should show error message with the error code
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toBeVisible({ timeout: 5000 });
    await expect(statusTitle).toContainText(/Thanh toán thất bại/);

    // Should display the error code in description
    const description = page.locator('text=/Mã lỗi: 99/');
    await expect(description).toBeVisible();
  });

  test('should handle Bank Transfer callback with missing status', async ({
    page,
  }) => {
    // Navigate to Bank Transfer callback with NO status
    await page.goto('/payment/bank-transfer/callback');

    // Callback page should load
    const callbackPage = page.locator(
      '[data-testid="bank-transfer-callback-page"]'
    );
    await expect(callbackPage).toBeVisible({ timeout: 10000 });

    // Should default to pending state when no status provided
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toBeVisible({ timeout: 5000 });
    await expect(statusTitle).toContainText(/Đang chờ xác nhận chuyển khoản/);
  });
});
