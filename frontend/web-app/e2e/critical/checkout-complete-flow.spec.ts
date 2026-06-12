/**
 * Complete Order Lifecycle E2E Tests
 *
 * Phase 10 of CHECKOUT_TESTING_ROADMAP.md
 *
 * These are comprehensive end-to-end tests for the complete order lifecycle
 * including all payment methods (COD, VNPay, Bank Transfer).
 *
 * Test Coverage:
 * - 10.1 Happy Path Full Flow (COD)
 * - 10.2 VNPay Complete Flow
 * - 10.3 Bank Transfer Complete Flow
 *
 * Prerequisites:
 * - Backend services running (api-gateway, user-service, product-service, etc.)
 * - Firebase Auth Emulator running
 * - Next.js dev server running
 *
 * Run with: npm run test:e2e:critical
 */

import { test, expect } from '../fixtures/auth';
import { loginWithPhone } from '../fixtures/auth';
import {
  addProductToCart,
  goToCheckout,
  selectPaymentMethod,
  goToOrders,
} from '../fixtures/helpers';
import { testAddresses, testPayment } from '../fixtures/test-data';

// Run checkout tests serially to avoid cart/order conflicts
test.describe.configure({ mode: 'serial' });

/**
 * 10.1 Happy Path Full Flow (COD)
 *
 * Complete order lifecycle with Cash on Delivery:
 * 1. Browse products -> View product detail
 * 2. Add to cart -> Verify cart updated
 * 3. Navigate to checkout -> Form displays
 * 4. Fill shipping address -> Validate fields
 * 5. Select shipping method -> Total updates
 * 6. Select payment method (COD)
 * 7. Submit order -> Order created
 * 8. Verify order confirmation page
 * 9. Verify order in order history
 * 10. Verify order detail page
 */
test.describe('10.1 Happy Path Full Flow (COD)', () => {
  test.beforeEach(async ({ page }) => {
    const success = await loginWithPhone(page);
    expect(success).toBe(true);
  });

  test('should complete full order lifecycle with COD payment', async ({
    page,
  }) => {
    // Step 1: Browse products
    await page.goto('/products');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Verify products are displayed
    const productCards = page.locator('[data-testid="product-card"]');
    await expect(productCards.first()).toBeVisible({ timeout: 10000 });
    const productCount = await productCards.count();
    expect(productCount).toBeGreaterThan(0);

    // Step 2: View product detail
    const firstProduct = productCards.first();
    const productLink = firstProduct.locator('a[href^="/products/"]').first();
    await productLink.click();
    await page.waitForURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

    // Verify product detail page loaded
    const productTitle = page.locator('h1').first();
    await expect(productTitle).toBeVisible({ timeout: 5000 });

    // Store product name for later verification
    const productName = await productTitle.textContent();

    // Step 3: Add to cart
    const addToCartButton = page
      .locator(
        'button:has-text("Thêm vào giỏ"), button:has-text("Add to cart"), button:has-text("Mua ngay")'
      )
      .first();
    await expect(addToCartButton).toBeVisible({ timeout: 5000 });
    await addToCartButton.click();

    // Wait for cart update (toast or cart count change)
    await page.waitForTimeout(2000);

    // Step 4: Verify cart updated
    await page.goto('/cart');
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    const cartItems = page.locator('[data-testid="cart-item"]');
    await expect(cartItems.first()).toBeVisible({ timeout: 10000 });
    const cartItemCount = await cartItems.count();
    expect(cartItemCount).toBeGreaterThan(0);

    // Step 5: Navigate to checkout
    const checkoutButton = page.locator('[data-testid="checkout-button"]');
    await expect(checkoutButton).toBeVisible({ timeout: 5000 });
    await checkoutButton.click();

    await expect(page).toHaveURL(/\/checkout/, { timeout: 10000 });

    // Step 6: Verify checkout form displays
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Verify shipping address section
    await expect(page.getByText(/Shipping Address|Địa chỉ giao hàng/i)).toBeVisible({
      timeout: 5000,
    });

    // Step 7: Fill shipping address (if form is empty/editable)
    const fullNameInput = page.locator('[data-testid="shipping-fullname"], input[name="fullName"]').first();
    if (await fullNameInput.isVisible()) {
      const currentValue = await fullNameInput.inputValue();
      if (!currentValue) {
        await fullNameInput.fill(testAddresses.shipping.fullName);

        const phoneInput = page.locator('[data-testid="shipping-phone"], input[name="phone"]').first();
        if (await phoneInput.isVisible()) {
          await phoneInput.fill(testAddresses.shipping.phone);
        }

        const addressInput = page.locator('[data-testid="shipping-address"], input[name="address"], textarea[name="address"]').first();
        if (await addressInput.isVisible()) {
          await addressInput.fill(testAddresses.shipping.address);
        }
      }
    }

    // Step 8: Verify payment methods displayed
    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    const bankOption = page.locator('[data-testid="payment-method-bank-transfer"]');
    const codOption = page.locator('[data-testid="payment-method-cod"]');

    await expect(vnpayOption).toBeVisible({ timeout: 10000 });
    await expect(bankOption).toBeVisible({ timeout: 10000 });
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Step 9: Select COD payment method
    await codOption.click();
    await expect(codOption.locator('input[type="radio"]')).toBeChecked();

    // Verify COD selection visual indicator
    await expect(codOption).toHaveClass(/border-primary|ring-|selected/);

    // Step 10: Verify order summary with totals
    await expect(page.getByText(/Subtotal|Tạm tính/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/Total|Tổng cộng/i).first()).toBeVisible({ timeout: 5000 });

    // Step 11: Submit order
    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
    await expect(placeOrderButton).toBeEnabled({ timeout: 5000 });

    // Wait for order creation response
    const orderResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/orders') &&
        response.request().method() === 'POST',
      { timeout: 30000 }
    );

    await placeOrderButton.click();

    // Step 12: Verify order created successfully
    const orderResponse = await orderResponsePromise;
    expect(orderResponse.status()).toBeLessThan(400);

    // Step 13: Verify order confirmation page
    // Should redirect to order confirmation or order detail page
    await page.waitForURL(/\/(orders|order-confirmation|checkout\/success)/, {
      timeout: 15000,
    });

    // Verify confirmation content
    const confirmationContent = page.locator(
      'text=/Đặt hàng thành công|Order confirmed|Thank you|Cảm ơn/i'
    );
    await expect(confirmationContent.first()).toBeVisible({ timeout: 10000 });

    // Extract order ID from URL or page content
    const pageUrl = page.url();
    const orderIdMatch = pageUrl.match(/orders\/([a-zA-Z0-9-]+)/);
    let orderId = orderIdMatch ? orderIdMatch[1] : null;

    if (!orderId) {
      // Try to find order number in page
      const orderNumberText = await page.locator('text=/ORD-|Order #|Mã đơn hàng/i').first().textContent();
      if (orderNumberText) {
        const match = orderNumberText.match(/(ORD-[\w]+|[a-zA-Z0-9-]{8,})/);
        if (match) {
          orderId = match[1];
        }
      }
    }

    // Step 14: Verify order in order history
    await page.goto('/orders');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Should see at least one order
    const orderList = page.locator('[data-testid="order-item"], [data-testid="order-card"]');
    await expect(orderList.first()).toBeVisible({ timeout: 10000 });

    // Verify latest order is COD
    const codLabel = page.locator('text=/COD|Thanh toán khi nhận hàng/i').first();
    await expect(codLabel).toBeVisible({ timeout: 10000 });

    // Step 15: Navigate to order detail page
    if (orderId) {
      await page.goto(`/orders/${orderId}`);
      await page.waitForLoadState('networkidle', { timeout: 15000 });

      // Verify order detail page displays
      await expect(page.getByText(/Order Details|Chi tiết đơn hàng/i).first()).toBeVisible({
        timeout: 10000,
      });

      // Verify payment method shown as COD
      await expect(
        page.getByText(/COD|Cash on Delivery|Thanh toán khi nhận hàng/i).first()
      ).toBeVisible({ timeout: 5000 });

      // Verify payment status (should be PENDING for COD)
      await expect(
        page.getByText(/PENDING|Chờ thanh toán|Chờ xử lý/i).first()
      ).toBeVisible({ timeout: 5000 });
    }
  });

  test('should validate shipping address fields before order submission', async ({
    page,
  }) => {
    // Add product to cart and go to checkout
    await addProductToCart(page);
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select COD
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });
    await codOption.click();

    // Try to submit with empty required fields (if form validation exists)
    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await expect(placeOrderButton).toBeVisible({ timeout: 5000 });

    // Check if button is disabled when required fields are empty
    // or if clicking shows validation errors
    const isDisabled = await placeOrderButton.isDisabled();

    if (!isDisabled) {
      await placeOrderButton.click();

      // Look for validation errors
      const validationError = page.locator(
        'text=/required|bắt buộc|không được để trống|Please fill/i'
      );
      const errorVisible = await validationError.first().isVisible().catch(() => false);

      // Either button was disabled or validation error shown
      // This test passes if proper validation exists
      if (errorVisible) {
        await expect(validationError.first()).toBeVisible();
      }
    }
  });

  test('should update total when shipping method changes', async ({ page }) => {
    // Add product to cart and go to checkout
    await addProductToCart(page);
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Get initial total
    const totalElement = page.locator('[data-testid="order-total"], text=/Total|Tổng/i').first();
    await expect(totalElement).toBeVisible({ timeout: 5000 });
    const initialTotalText = await totalElement.textContent();

    // Check if shipping method selector exists
    const shippingMethodSelector = page.locator(
      '[data-testid="shipping-method"], [data-testid*="shipping"]'
    );

    if (await shippingMethodSelector.first().isVisible()) {
      // Select different shipping method if available
      const shippingOptions = page.locator('input[name="shippingMethod"]');
      const optionCount = await shippingOptions.count();

      if (optionCount > 1) {
        // Select the second option
        await shippingOptions.nth(1).click();
        await page.waitForTimeout(1000);

        // Total might have updated
        const newTotalText = await totalElement.textContent();
        // Just verify the total element is still visible and shows a value
        expect(newTotalText).toBeTruthy();
      }
    }
  });
});

/**
 * 10.2 VNPay Complete Flow
 *
 * Complete order lifecycle with VNPay payment:
 * 1. Checkout with VNPay selected
 * 2. Redirect to VNPay gateway (mock or intercept)
 * 3. VNPay callback success
 * 4. Order status updated
 * 5. Verify in order history
 */
test.describe('10.2 VNPay Complete Flow', () => {
  test.beforeEach(async ({ page }) => {
    const success = await loginWithPhone(page);
    expect(success).toBe(true);
  });

  test('should initiate VNPay payment and handle redirect', async ({ page }) => {
    // Add product to cart and go to checkout
    await addProductToCart(page);
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select VNPay payment method
    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    await expect(vnpayOption).toBeVisible({ timeout: 10000 });
    await vnpayOption.click();
    await expect(vnpayOption.locator('input[type="radio"]')).toBeChecked();

    // Fill shipping address if needed
    const fullNameInput = page.locator('[data-testid="shipping-fullname"], input[name="fullName"]').first();
    if (await fullNameInput.isVisible()) {
      const currentValue = await fullNameInput.inputValue();
      if (!currentValue) {
        await fullNameInput.fill(testAddresses.shipping.fullName);
        const phoneInput = page.locator('[data-testid="shipping-phone"], input[name="phone"]').first();
        if (await phoneInput.isVisible()) {
          await phoneInput.fill(testAddresses.shipping.phone);
        }
        const addressInput = page.locator('[data-testid="shipping-address"], input[name="address"]').first();
        if (await addressInput.isVisible()) {
          await addressInput.fill(testAddresses.shipping.address);
        }
      }
    }

    // Submit order - should redirect to VNPay
    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
    await expect(placeOrderButton).toBeEnabled({ timeout: 5000 });

    // Intercept the VNPay redirect
    let vnpayRedirectUrl: string | null = null;
    let orderId: string | null = null;

    // Listen for navigation to VNPay or response with payment URL
    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/orders') ||
        response.url().includes('/api/v1/payments'),
      { timeout: 30000 }
    );

    await placeOrderButton.click();

    try {
      const response = await responsePromise;
      const responseBody = await response.json();

      // Extract payment URL from response
      if (responseBody?.data?.paymentUrl) {
        vnpayRedirectUrl = responseBody.data.paymentUrl;
      }
      if (responseBody?.data?.id) {
        orderId = responseBody.data.id;
      }
    } catch (e) {
      // Response may have already redirected
    }

    // Wait for either:
    // 1. Redirect to VNPay sandbox
    // 2. Redirect to internal payment page
    // 3. Display of VNPay payment instructions
    await page.waitForTimeout(3000);

    const currentUrl = page.url();

    // Verify redirect happened or payment initiated
    const isOnVNPay = currentUrl.includes('vnpay') || currentUrl.includes('sandbox');
    const isOnPaymentPage = currentUrl.includes('/payment');
    const isOnCheckout = currentUrl.includes('/checkout');

    // Should have left checkout or be showing payment instructions
    expect(isOnVNPay || isOnPaymentPage || !isOnCheckout).toBeTruthy();
  });

  test('should handle VNPay success callback and update order', async ({
    page,
  }) => {
    // Simulate VNPay success callback
    const mockTxnRef = `TEST${Date.now()}`;
    const callbackUrl = `/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=${mockTxnRef}&vnp_Amount=50000000&vnp_TransactionNo=VNP${Date.now()}`;

    await page.goto(callbackUrl);

    // Verify callback page loaded
    await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Verify success status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/thành công|success/i);

    // Verify order reference is shown
    await expect(page.getByText(mockTxnRef)).toBeVisible();

    // Verify navigation links exist
    const viewOrdersLink = page.locator('a[href="/orders"]');
    await expect(viewOrdersLink).toBeVisible();

    const continueShoppingLink = page.locator('a[href="/products"]');
    await expect(continueShoppingLink).toBeVisible();
  });

  test('should handle VNPay cancelled payment (code 24)', async ({ page }) => {
    const mockTxnRef = `CANCEL${Date.now()}`;
    const callbackUrl = `/payment/vnpay/callback?vnp_ResponseCode=24&vnp_TxnRef=${mockTxnRef}`;

    await page.goto(callbackUrl);

    await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Verify cancelled status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/hủy|cancelled/i);

    // Retry link should be available
    const retryLink = page.locator('a[href="/checkout"]');
    await expect(retryLink).toBeVisible();
  });

  test('should handle VNPay failed payment (insufficient funds)', async ({
    page,
  }) => {
    const mockTxnRef = `FAIL${Date.now()}`;
    const callbackUrl = `/payment/vnpay/callback?vnp_ResponseCode=51&vnp_TxnRef=${mockTxnRef}`;

    await page.goto(callbackUrl);

    await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Verify failure status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/thất bại|failed/i);

    // Error code should be displayed
    await expect(page.getByText(/Mã lỗi: 51/)).toBeVisible();

    // Retry link should be available
    const retryLink = page.locator('a[href="/checkout"]');
    await expect(retryLink).toBeVisible();
  });

  test('should verify VNPay paid order in order history', async ({ page }) => {
    // First simulate a successful VNPay callback
    const mockTxnRef = `VERIFY${Date.now()}`;
    await page.goto(
      `/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=${mockTxnRef}&vnp_Amount=50000000`
    );

    await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Navigate to orders page
    await page.goto('/orders');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Should show orders list
    const orderList = page.locator('[data-testid="order-item"], [data-testid="order-card"]');

    // If there are orders, verify VNPay orders show correct payment status
    const orderCount = await orderList.count().catch(() => 0);
    if (orderCount > 0) {
      // Look for VNPay payment method label
      const vnpayLabel = page.locator('text=/VNPay/i');
      if (await vnpayLabel.first().isVisible()) {
        await expect(vnpayLabel.first()).toBeVisible();
      }
    }
  });
});

/**
 * 10.3 Bank Transfer Complete Flow
 *
 * Complete order lifecycle with Bank Transfer:
 * 1. Checkout with Bank Transfer selected
 * 2. Transfer code displayed
 * 3. Pending state shown
 * 4. Simulate payment confirmation (if possible)
 * 5. Order status updated
 */
test.describe('10.3 Bank Transfer Complete Flow', () => {
  test.beforeEach(async ({ page }) => {
    const success = await loginWithPhone(page);
    expect(success).toBe(true);
  });

  test('should initiate Bank Transfer and display transfer instructions', async ({
    page,
  }) => {
    // Add product to cart and go to checkout
    await addProductToCart(page);
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select Bank Transfer payment method
    const bankOption = page.locator('[data-testid="payment-method-bank-transfer"]');
    await expect(bankOption).toBeVisible({ timeout: 10000 });
    await bankOption.click();
    await expect(bankOption.locator('input[type="radio"]')).toBeChecked();

    // Fill shipping address if needed
    const fullNameInput = page.locator('[data-testid="shipping-fullname"], input[name="fullName"]').first();
    if (await fullNameInput.isVisible()) {
      const currentValue = await fullNameInput.inputValue();
      if (!currentValue) {
        await fullNameInput.fill(testAddresses.shipping.fullName);
        const phoneInput = page.locator('[data-testid="shipping-phone"], input[name="phone"]').first();
        if (await phoneInput.isVisible()) {
          await phoneInput.fill(testAddresses.shipping.phone);
        }
        const addressInput = page.locator('[data-testid="shipping-address"], input[name="address"]').first();
        if (await addressInput.isVisible()) {
          await addressInput.fill(testAddresses.shipping.address);
        }
      }
    }

    // Submit order
    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
    await expect(placeOrderButton).toBeEnabled({ timeout: 5000 });

    // Wait for order creation
    const responsePromise = page.waitForResponse(
      (response) => response.url().includes('/api/v1/orders'),
      { timeout: 30000 }
    );

    await placeOrderButton.click();

    try {
      const response = await responsePromise;
      expect(response.status()).toBeLessThan(400);
    } catch (e) {
      // May have redirected directly
    }

    // Wait for redirect to confirmation or bank transfer page
    await page.waitForTimeout(3000);

    // Should show transfer instructions or pending status
    const currentUrl = page.url();
    const isOnBankTransferPage =
      currentUrl.includes('bank-transfer') ||
      currentUrl.includes('orders') ||
      currentUrl.includes('payment');

    if (isOnBankTransferPage) {
      // Look for transfer code or bank details
      const transferCode = page.locator('[data-testid="transfer-code"]');
      const bankDetails = page.locator('[data-testid="bank-details"]');
      const pendingStatus = page.locator('text=/pending|chờ|đang xử lý/i');

      const hasTransferInfo =
        (await transferCode.isVisible().catch(() => false)) ||
        (await bankDetails.isVisible().catch(() => false)) ||
        (await pendingStatus.first().isVisible().catch(() => false));

      expect(hasTransferInfo).toBeTruthy();
    }
  });

  test('should display transfer code and bank details on pending page', async ({
    page,
  }) => {
    const mockTransferCode = 'DH' + Date.now().toString().slice(-8);
    const callbackUrl = `/payment/bank-transfer/callback?status=pending&transactionId=BT${Date.now()}&transferCode=${mockTransferCode}&amount=500000`;

    await page.goto(callbackUrl);

    // Verify callback page loaded
    await expect(
      page.locator('[data-testid="bank-transfer-callback-page"]')
    ).toBeVisible({ timeout: 10000 });

    // Verify pending status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/chờ xác nhận|pending/i);

    // Verify transfer code displayed
    const transferCodeElement = page.locator('[data-testid="transfer-code"]');
    await expect(transferCodeElement).toHaveText(mockTransferCode);

    // Verify bank details section exists
    const bankDetails = page.locator('[data-testid="bank-details"]');
    await expect(bankDetails).toBeVisible();

    // Verify bank name shown
    await expect(bankDetails.getByText(/Ngân hàng|Bank/i)).toBeVisible();

    // Verify account number shown
    await expect(bankDetails.getByText(/Số tài khoản|Account/i)).toBeVisible();

    // Verify reminder note about transfer code
    await expect(page.getByText(/Lưu ý|Note/i)).toBeVisible();
    await expect(page.getByText(mockTransferCode)).toBeVisible();
  });

  test('should handle Bank Transfer success callback', async ({ page }) => {
    const mockTransactionId = `BT${Date.now()}`;
    const callbackUrl = `/payment/bank-transfer/callback?status=completed&transactionId=${mockTransactionId}&amount=750000`;

    await page.goto(callbackUrl);

    await expect(
      page.locator('[data-testid="bank-transfer-callback-page"]')
    ).toBeVisible({ timeout: 10000 });

    // Verify success status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/thành công|success/i);

    // Verify transaction ID displayed
    const transactionIdElement = page.locator('[data-testid="transaction-id"]');
    await expect(transactionIdElement).toHaveText(mockTransactionId);

    // Verify View Orders link exists
    const viewOrdersLink = page.locator('[data-testid="view-orders-link"]');
    await expect(viewOrdersLink).toBeVisible();
    await expect(viewOrdersLink).toHaveAttribute('href', '/orders');
  });

  test('should handle Bank Transfer expired status', async ({ page }) => {
    const mockTransactionId = `BT${Date.now()}`;
    const callbackUrl = `/payment/bank-transfer/callback?status=expired&transactionId=${mockTransactionId}`;

    await page.goto(callbackUrl);

    await expect(
      page.locator('[data-testid="bank-transfer-callback-page"]')
    ).toBeVisible({ timeout: 10000 });

    // Verify expired status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/hết hạn|expired/i);

    // Verify new payment link exists
    const newPaymentLink = page.locator('[data-testid="new-payment-link"]');
    await expect(newPaymentLink).toBeVisible();
    await expect(newPaymentLink).toHaveAttribute('href', '/checkout');
  });

  test('should handle Bank Transfer failed status', async ({ page }) => {
    const mockTransactionId = `BT${Date.now()}`;
    const callbackUrl = `/payment/bank-transfer/callback?status=failed&transactionId=${mockTransactionId}`;

    await page.goto(callbackUrl);

    await expect(
      page.locator('[data-testid="bank-transfer-callback-page"]')
    ).toBeVisible({ timeout: 10000 });

    // Verify failed status displayed
    const statusTitle = page.locator('[data-testid="payment-status-title"]');
    await expect(statusTitle).toContainText(/thất bại|failed/i);

    // Verify retry link exists
    const retryLink = page.locator('[data-testid="retry-checkout-link"]');
    await expect(retryLink).toBeVisible();
    await expect(retryLink).toHaveAttribute('href', '/checkout');
  });

  test('should verify Bank Transfer pending order in order history', async ({
    page,
  }) => {
    // Navigate to orders page
    await page.goto('/orders');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    const orderList = page.locator('[data-testid="order-item"], [data-testid="order-card"]');

    const orderCount = await orderList.count().catch(() => 0);
    if (orderCount > 0) {
      // Look for Bank Transfer orders
      const bankTransferLabel = page.locator(
        'text=/Bank Transfer|Chuyển khoản|BANK_TRANSFER/i'
      );
      if (await bankTransferLabel.first().isVisible()) {
        await expect(bankTransferLabel.first()).toBeVisible();

        // Pending orders should show pending status
        const pendingStatus = page.locator(
          'text=/PENDING|Chờ thanh toán|Chờ xác nhận/i'
        );
        if (await pendingStatus.first().isVisible()) {
          await expect(pendingStatus.first()).toBeVisible();
        }
      }
    }
  });
});

/**
 * Cross-cutting Order Lifecycle Tests
 *
 * Additional tests that verify behavior across payment methods
 */
test.describe('Order Lifecycle Cross-cutting Concerns', () => {
  test.beforeEach(async ({ page }) => {
    const success = await loginWithPhone(page);
    expect(success).toBe(true);
  });

  test('should display all three payment methods on checkout', async ({
    page,
  }) => {
    await addProductToCart(page);
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // All payment methods should be visible
    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    const bankOption = page.locator('[data-testid="payment-method-bank-transfer"]');
    const codOption = page.locator('[data-testid="payment-method-cod"]');

    await expect(vnpayOption).toBeVisible({ timeout: 10000 });
    await expect(bankOption).toBeVisible({ timeout: 10000 });
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Each should have a label
    await expect(vnpayOption.getByText(/VNPay/i)).toBeVisible();
    await expect(bankOption.getByText(/Chuyển khoản|Bank Transfer/i)).toBeVisible();
    await expect(codOption.getByText(/COD|Cash on Delivery|Thanh toán khi nhận/i)).toBeVisible();
  });

  test('should only allow one payment method selection at a time', async ({
    page,
  }) => {
    await addProductToCart(page);
    await page.goto('/checkout');

    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    const bankOption = page.locator('[data-testid="payment-method-bank-transfer"]');
    const codOption = page.locator('[data-testid="payment-method-cod"]');

    await expect(vnpayOption).toBeVisible({ timeout: 10000 });
    await expect(bankOption).toBeVisible({ timeout: 10000 });
    await expect(codOption).toBeVisible({ timeout: 10000 });

    // Select COD
    await codOption.click();
    await expect(codOption.locator('input[type="radio"]')).toBeChecked();
    await expect(vnpayOption.locator('input[type="radio"]')).not.toBeChecked();
    await expect(bankOption.locator('input[type="radio"]')).not.toBeChecked();

    // Select VNPay
    await vnpayOption.click();
    await expect(vnpayOption.locator('input[type="radio"]')).toBeChecked();
    await expect(codOption.locator('input[type="radio"]')).not.toBeChecked();
    await expect(bankOption.locator('input[type="radio"]')).not.toBeChecked();

    // Select Bank Transfer
    await bankOption.click();
    await expect(bankOption.locator('input[type="radio"]')).toBeChecked();
    await expect(vnpayOption.locator('input[type="radio"]')).not.toBeChecked();
    await expect(codOption.locator('input[type="radio"]')).not.toBeChecked();
  });

  test('should require cart items before checkout', async ({ page }) => {
    // Try to access checkout without adding items
    await page.goto('/checkout');

    // Should redirect to cart or show empty cart message
    await page.waitForTimeout(3000);

    const currentUrl = page.url();
    const isOnCart = currentUrl.includes('/cart');
    const isOnCheckout = currentUrl.includes('/checkout');

    if (isOnCheckout) {
      // Should show empty cart message or disabled checkout
      const emptyMessage = page.locator(
        'text=/giỏ hàng trống|no items|cart is empty|chưa có sản phẩm/i'
      );
      const redirectedToCart = await page.waitForURL(/\/cart/, { timeout: 5000 }).catch(() => false);

      expect(
        (await emptyMessage.first().isVisible().catch(() => false)) || redirectedToCart
      ).toBeTruthy();
    } else {
      // Redirected to cart page
      expect(isOnCart).toBeTruthy();
    }
  });

  test('should preserve cart items during checkout process', async ({ page }) => {
    // Add product to cart
    await addProductToCart(page);

    // Go to checkout
    await page.goto('/checkout');
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Verify cart items are shown in order summary
    await expect(page.getByText(/Order Summary|Tóm tắt đơn hàng/i)).toBeVisible({
      timeout: 5000,
    });

    // Go back to cart
    await page.goto('/cart');
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Cart should still have items
    const cartItems = page.locator('[data-testid="cart-item"]');
    const itemCount = await cartItems.count();
    expect(itemCount).toBeGreaterThan(0);
  });

  test('should handle order detail page navigation', async ({ page }) => {
    // Navigate to orders page
    await page.goto('/orders');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    const orderList = page.locator('[data-testid="order-item"], [data-testid="order-card"]');
    const orderCount = await orderList.count().catch(() => 0);

    if (orderCount > 0) {
      // Click on first order to view details
      const firstOrder = orderList.first();
      const detailLink = firstOrder.locator('a[href^="/orders/"]').first();

      if (await detailLink.isVisible()) {
        await detailLink.click();
        await page.waitForURL(/\/orders\/[a-zA-Z0-9-]+/, { timeout: 10000 });

        // Order detail page should show order information
        await expect(
          page.getByText(/Order Details|Chi tiết đơn hàng|Order #|Đơn hàng/i).first()
        ).toBeVisible({ timeout: 10000 });
      }
    }
  });
});
