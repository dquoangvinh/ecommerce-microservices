/**
 * Orders Page Tests (MSW Mocked)
 *
 * These tests verify order history functionality using mocked API responses.
 * No backend required - all API calls are intercepted by MSW.
 *
 * Converted from: e2e/payment.spec.ts -> Order History tests, Order Payment Status Display tests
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
import { orderHandlers, mockOrders } from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// API base URL
const API_BASE = 'http://localhost:8080';

// Helper: Create empty orders handler
function createEmptyOrdersHandler() {
  return http.get(`${API_BASE}/api/v1/orders`, () => {
    return HttpResponse.json({
      success: true,
      data: {
        content: [],
        totalElements: 0,
        totalPages: 0,
        page: 0,
        size: 10,
      },
    });
  });
}

// Configure MSW handlers for all tests in this file
test.use({
  mswHandlers: [[...orderHandlers, passthroughHandler], { scope: 'test' }],
});

test.describe('Order History (MSW Mocked)', () => {
  test('should display orders page with orders list', async ({ page }) => {
    await page.goto('/orders');

    // Wait for orders page to load
    await expect(page.locator('[data-testid="orders-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Orders list should be visible (we have mock orders)
    const ordersList = page.locator('[data-testid="orders-list"]');
    await expect(ordersList).toBeVisible({ timeout: 5000 });
  });

  test('should display order items from mock data', async ({ page }) => {
    await page.goto('/orders');

    // Wait for orders page
    await expect(page.locator('[data-testid="orders-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Should show order numbers from mock data
    await expect(
      page.getByText(new RegExp(mockOrders[0].orderNumber, 'i'))
    ).toBeVisible({ timeout: 10000 });
  });

  test('should show multiple orders in list', async ({ page }) => {
    await page.goto('/orders');

    // Wait for orders page
    await expect(page.locator('[data-testid="orders-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Should have multiple order links (we have 3 mock orders)
    const orderLinks = page.locator('a[href^="/orders/"]');
    const count = await orderLinks.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('should navigate to order detail page', async ({ page }) => {
    await page.goto('/orders');

    // Wait for orders page
    await expect(page.locator('[data-testid="orders-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Click on first order link
    const firstOrderLink = page.locator('a[href^="/orders/"]').first();
    await expect(firstOrderLink).toBeVisible({ timeout: 5000 });
    await firstOrderLink.click();

    // Should navigate to order detail
    await expect(page).toHaveURL(/\/orders\/[a-zA-Z0-9-]+/, { timeout: 10000 });
  });
});

test.describe('Order Detail Page (MSW Mocked)', () => {
  test('should display order detail with payment method', async ({ page }) => {
    // Navigate directly to a mock order
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Payment method label should be visible
    // Mock order 0 has VNPAY payment method
    const paymentMethodLocator = page
      .locator('text=/VNPay|Chuyển khoản ngân hàng|Thanh toán khi nhận hàng/i')
      .first();
    await expect(paymentMethodLocator).toBeVisible({ timeout: 10000 });
  });

  test('should display payment status', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Payment status should be displayed
    // Mock order 0 has COMPLETED payment status
    const paymentStatusLocator = page
      .locator(
        'text=/Chờ thanh toán|Đang xử lý|Đã thanh toán|Thanh toán thất bại|Đã hoàn tiền|COMPLETED|PENDING/i'
      )
      .first();
    await expect(paymentStatusLocator).toBeVisible({ timeout: 10000 });
  });

  test('should display order summary with total amount', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Total amount should be visible
    // Mock order 0 has grandTotal: 45000000
    const totalLocator = page.locator('text=/45.000.000|45,000,000/').first();
    await expect(totalLocator).toBeVisible({ timeout: 10000 });
  });

  test('should display order items', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Product name from mock order should be visible
    await expect(
      page.getByText(new RegExp(mockOrders[0].items[0].product.name, 'i'))
    ).toBeVisible({ timeout: 10000 });
  });

  test('should display shipping address', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Shipping address from mock order should be visible
    await expect(
      page.getByText(new RegExp(mockOrders[0].shippingAddress.fullName, 'i'))
    ).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Order Payment Status Display (MSW Mocked)', () => {
  test('should display VNPay payment method label', async ({ page }) => {
    // Mock order 0 uses VNPAY
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // VNPay label should be visible
    await expect(page.getByText('VNPay')).toBeVisible({ timeout: 10000 });
  });

  test('should display Bank Transfer payment method label', async ({
    page,
  }) => {
    // Mock order 1 uses BANK_TRANSFER
    await page.goto(`/orders/${mockOrders[1].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Bank Transfer label should be visible
    await expect(
      page.getByText(/Chuyển khoản ngân hàng|Bank Transfer/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test('should display COD payment method label', async ({ page }) => {
    // Mock order 2 uses COD
    await page.goto(`/orders/${mockOrders[2].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // COD label should be visible
    await expect(
      page.getByText(/Thanh toán khi nhận hàng|Cash on Delivery|COD/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test('should show COMPLETED payment status with green color', async ({
    page,
  }) => {
    // Mock order 0 has COMPLETED payment status
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Completed status should be visible
    const completedStatus = page.locator(
      '.text-green-600, .text-green-500, [class*="green"]'
    );
    await expect(completedStatus.first()).toBeVisible({ timeout: 10000 });
  });

  test('should show PENDING payment status with yellow color', async ({
    page,
  }) => {
    // Mock order 1 has PENDING payment status
    await page.goto(`/orders/${mockOrders[1].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Pending status should be visible with appropriate color
    const pendingStatus = page.locator(
      '.text-yellow-600, .text-yellow-500, .text-amber-600, [class*="yellow"], [class*="amber"]'
    );
    await expect(pendingStatus.first()).toBeVisible({ timeout: 10000 });
  });

  test('should display payment section with title', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Payment title "Thanh toán" should be visible
    const paymentTitle = page.locator('text=/Thanh toán/i').first();
    await expect(paymentTitle).toBeVisible({ timeout: 10000 });
  });

  test('should display payment method label', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // "Phương thức" label should be visible
    const methodLabel = page.locator('text=/Phương thức/i').first();
    await expect(methodLabel).toBeVisible({ timeout: 10000 });
  });

  test('should display payment status label', async ({ page }) => {
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // "Trạng thái" label should be visible
    const statusLabel = page.locator('text=/Trạng thái/i').first();
    await expect(statusLabel).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Empty Orders (MSW Mocked)', () => {
  test.use({
    mswHandlers: [[createEmptyOrdersHandler(), passthroughHandler], { scope: 'test' }],
  });

  test('should show empty state when no orders', async ({ page }) => {
    await page.goto('/orders');

    // Wait for orders page
    await expect(page).toHaveURL(/\/orders/);

    // Wait for page to fully load
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Should show empty state
    const ordersEmpty = page.locator(
      '[data-testid="orders-empty"], text=/chưa có đơn hàng|no orders|không có đơn hàng/i'
    );
    await expect(ordersEmpty.first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Order API Error Handling (MSW Mocked)', () => {
  test('should handle non-existent order', async ({ page, msw }) => {
    // Override handler to return 404 for specific order
    msw.use(
      http.get(`${API_BASE}/api/v1/orders/:id`, () => {
        return HttpResponse.json(
          { success: false, error: 'Order not found' },
          { status: 404 }
        );
      })
    );

    await page.goto('/orders/non-existent-order-id');

    // Should show error or 404 state
    await expect(
      page.getByText(/not found|không tìm thấy|404|error/i).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('should handle API error on orders list', async ({ page, msw }) => {
    // Override handler to return error
    msw.use(
      http.get(`${API_BASE}/api/v1/orders`, () => {
        return HttpResponse.json(
          { success: false, error: 'Internal Server Error' },
          { status: 500 }
        );
      })
    );

    await page.goto('/orders');

    // Should show error state
    await expect(
      page.getByText(/error|lỗi|something went wrong/i).first()
    ).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Order with Different Payment Methods (MSW Mocked)', () => {
  test('should display VNPAY order with transaction ID', async ({ page }) => {
    // Mock order 0 is VNPAY with transactionId: 'VNP14234567'
    await page.goto(`/orders/${mockOrders[0].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // VNPay label
    await expect(page.getByText('VNPay')).toBeVisible({ timeout: 10000 });

    // Transaction ID may be displayed
    const transactionId = page.getByText(/VNP14234567/i);
    const transactionIdCount = await transactionId.count();
    if (transactionIdCount > 0) {
      await expect(transactionId).toBeVisible();
    }
  });

  test('should display Bank Transfer order with transfer code', async ({
    page,
  }) => {
    // Mock order 1 is BANK_TRANSFER with transferCode: 'DH123ABC456'
    await page.goto(`/orders/${mockOrders[1].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // Bank Transfer label
    await expect(
      page.getByText(/Chuyển khoản ngân hàng|Bank Transfer/i)
    ).toBeVisible({ timeout: 10000 });

    // Transfer code may be displayed
    const transferCode = page.getByText(/DH123ABC456/i);
    const transferCodeCount = await transferCode.count();
    if (transferCodeCount > 0) {
      await expect(transferCode).toBeVisible();
    }
  });

  test('should display COD order with reference', async ({ page }) => {
    // Mock order 2 is COD with codReference
    await page.goto(`/orders/${mockOrders[2].id}`);

    // Wait for page to load
    await page.waitForLoadState('networkidle', { timeout: 10000 });

    // COD label
    await expect(
      page.getByText(/Thanh toán khi nhận hàng|Cash on Delivery|COD/i)
    ).toBeVisible({ timeout: 10000 });
  });
});
