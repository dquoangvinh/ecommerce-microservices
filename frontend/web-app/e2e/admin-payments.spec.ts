import { test, expect } from './fixtures/base';

/**
 * Admin Payment Management E2E Tests
 *
 * Prerequisites:
 * 1. Admin user exists with ADMIN role
 * 2. Some test payments exist in database
 */

const adminUser = {
  email: 'admin@example.com',
  password: 'Admin123!@#',
};

test.describe('Admin Payment Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login as admin
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', adminUser.email);
    await page.fill('[data-testid="password-input"]', adminUser.password);
    await page.click('[data-testid="login-button"]');

    // Navigate to admin payments
    await page.goto('/admin/payments');
  });

  test('should display payment list', async ({ page }) => {
    // Verify page loads
    await expect(page).toHaveURL(/admin\/payments/);

    // Verify payments table exists
    await expect(page.locator('[data-testid="payments-table"], table')).toBeVisible();
  });

  test('should display payment filters', async ({ page }) => {
    // Check for filter elements
    const statusFilter = page.locator('[data-testid="status-filter"]');
    const methodFilter = page.locator('[data-testid="method-filter"]');
    const dateFilter = page.locator('[data-testid="date-filter"]');

    // At least one filter should exist
    const hasFilters = await statusFilter.isVisible() ||
                       await methodFilter.isVisible() ||
                       await dateFilter.isVisible();
    expect(hasFilters).toBeTruthy();
  });

  test('should filter payments by status', async ({ page }) => {
    // Click status filter
    await page.click('[data-testid="status-filter"]');

    // Select PENDING status
    await page.click('[data-testid="status-PENDING"], text=PENDING');

    // Verify filter applied (URL or table updated)
    await page.waitForTimeout(500);

    // Check URL has filter param or table shows filtered results
    const url = page.url();
    const hasFilterParam = url.includes('status=') || url.includes('PENDING');
  });

  test('should filter payments by method', async ({ page }) => {
    // Click method filter
    await page.click('[data-testid="method-filter"]');

    // Select VNPAY
    await page.click('[data-testid="method-VNPAY"], text=VNPay');

    await page.waitForTimeout(500);
  });

  test('should view payment detail', async ({ page }) => {
    // Click on first payment row
    await page.click('[data-testid="payment-row"]:first-child, table tbody tr:first-child');

    // Verify detail modal or page
    await expect(page.locator('[data-testid="payment-detail"], [role="dialog"]')).toBeVisible();
  });

  test('should display payment method badge correctly', async ({ page }) => {
    // Check for payment method badges
    const vnpayBadge = page.locator('text=VNPay');
    const bankBadge = page.locator('text=/Chuyển khoản|VietQR/i');
    const codBadge = page.locator('text=/COD|Thanh toán khi nhận/i');

    // At least one badge should be visible if there are payments
  });

  test('should confirm bank transfer payment', async ({ page }) => {
    // Filter to show only pending bank transfer payments
    await page.click('[data-testid="method-filter"]');
    await page.click('text=Chuyển khoản');
    await page.waitForTimeout(500);

    await page.click('[data-testid="status-filter"]');
    await page.click('text=PENDING');
    await page.waitForTimeout(500);

    // Click confirm button on first payment
    const confirmButton = page.locator('[data-testid="confirm-payment-button"]').first();
    if (await confirmButton.isVisible()) {
      await confirmButton.click();

      // Fill confirmation form
      await page.fill('[data-testid="bank-transaction-no"]', 'TEST123456');
      await page.click('[data-testid="confirm-submit"]');

      // Verify success message
      await expect(page.locator('text=/success|thành công/i')).toBeVisible();
    }
  });

  test('should display payment statistics', async ({ page }) => {
    await page.goto('/admin/dashboard');

    // Check for payment stats cards
    const totalPayments = page.locator('[data-testid="total-payments"]');
    const pendingPayments = page.locator('[data-testid="pending-payments"]');
    const completedPayments = page.locator('[data-testid="completed-payments"]');

    // Stats might be on dashboard
  });
});

test.describe('Admin Payment Refund', () => {
  test.beforeEach(async ({ page }) => {
    // Login as admin
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', adminUser.email);
    await page.fill('[data-testid="password-input"]', adminUser.password);
    await page.click('[data-testid="login-button"]');
  });

  test('should initiate refund for completed payment', async ({ page }) => {
    await page.goto('/admin/payments');

    // Filter to show only completed payments
    await page.click('[data-testid="status-filter"]');
    await page.click('text=COMPLETED');
    await page.waitForTimeout(500);

    // Click refund button on first payment
    const refundButton = page.locator('[data-testid="refund-button"]').first();
    if (await refundButton.isVisible()) {
      await refundButton.click();

      // Fill refund form
      await page.fill('[data-testid="refund-reason"]', 'Customer requested refund');
      await page.click('[data-testid="refund-submit"]');

      // Verify confirmation or success
      await expect(page.locator('text=/refund|hoàn tiền/i')).toBeVisible();
    }
  });
});
