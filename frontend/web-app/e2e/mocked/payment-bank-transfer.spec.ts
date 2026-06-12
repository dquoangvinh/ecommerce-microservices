/**
 * Bank Transfer Payment Flow Tests (MSW Mocked)
 *
 * Phase 7.2 of CHECKOUT_TESTING_ROADMAP.md
 *
 * Tests Bank Transfer payment flow including:
 * - Success (status=completed)
 * - Pending (status=pending with transfer instructions)
 * - Failed (status=failed)
 * - Expired (status=expired)
 * - Missing parameters handling
 */

import {
  test,
  expect,
  http,
  HttpResponse,
  passthrough,
} from 'next/experimental/testmode/playwright/msw';
import { productHandlers } from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// Configure MSW handlers
test.use({
  mswHandlers: [
    [...productHandlers, passthroughHandler],
    { scope: 'test' },
  ],
});

test.describe('7.2 Bank Transfer Flow Tests', () => {
  test.describe('Bank Transfer Success (status=completed)', () => {
    test('should display success message for completed status', async ({
      page,
    }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=completed&transactionId=BT123456&amount=500000'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show success title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('thành công');
    });

    test('should display transaction ID for success', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=completed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show transaction ID
      const transactionId = page.locator('[data-testid="transaction-id"]');
      await expect(transactionId).toHaveText('BT123456');
    });

    test('should show "View Orders" button on success', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=completed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have link to orders
      const ordersLink = page.locator('[data-testid="view-orders-link"]');
      await expect(ordersLink).toBeVisible();
      await expect(ordersLink).toHaveAttribute('href', '/orders');
    });

    test('should format amount correctly', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=completed&transactionId=BT123456&amount=750000'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show formatted amount
      const amount = page.locator('[data-testid="amount"]');
      await expect(amount).toContainText(/750.*000.*₫|750,000/);
    });
  });

  test.describe('Bank Transfer Pending (status=pending)', () => {
    test('should display pending message', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transactionId=BT123456&transferCode=DH789ABC&amount=500000'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show pending title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('Đang chờ xác nhận');
    });

    test('should display transfer code for pending', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transactionId=BT123456&transferCode=DH789ABC'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show transfer code
      const transferCode = page.locator('[data-testid="transfer-code"]');
      await expect(transferCode).toHaveText('DH789ABC');
    });

    test('should display bank transfer instructions', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transferCode=DH789ABC&amount=500000'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show bank details section
      const bankDetails = page.locator('[data-testid="bank-details"]');
      await expect(bankDetails).toBeVisible();

      // Should show bank name
      await expect(bankDetails.getByText(/Ngân hàng/)).toBeVisible();

      // Should show account number
      await expect(bankDetails.getByText(/Số tài khoản/)).toBeVisible();

      // Should show account name
      await expect(bankDetails.getByText(/Chủ tài khoản/)).toBeVisible();
    });

    test('should display transfer code reminder note', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transferCode=DH789ABC&amount=500000'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show reminder about transfer code in content
      await expect(page.getByText(/Lưu ý/)).toBeVisible();
      await expect(page.getByText('DH789ABC')).toBeVisible();
    });

    test('should have copy button for transfer code', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transferCode=DH789ABC'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have copy button (the button next to transfer code)
      const copyButton = page.locator('button[title="Sao chép mã"]');
      await expect(copyButton).toBeVisible();
    });

    test('should show "Check Order Status" button for pending', async ({
      page,
    }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transferCode=DH789ABC'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have link to check order
      const checkOrderLink = page.locator('[data-testid="check-order-link"]');
      await expect(checkOrderLink).toBeVisible();
      await expect(checkOrderLink).toHaveAttribute('href', '/orders');
    });
  });

  test.describe('Bank Transfer Failed (status=failed)', () => {
    test('should display failure message', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=failed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show failure title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('thất bại');
    });

    test('should show retry button for failed payment', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=failed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have retry link
      const retryLink = page.locator('[data-testid="retry-checkout-link"]');
      await expect(retryLink).toBeVisible();
      await expect(retryLink).toHaveAttribute('href', '/checkout');
    });

    test('should show home button for failed payment', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=failed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have home link
      const homeLink = page.locator('a[href="/"]');
      await expect(homeLink).toBeVisible();
    });
  });

  test.describe('Bank Transfer Expired (status=expired)', () => {
    test('should display expired message', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=expired&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show expired title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('hết hạn');
    });

    test('should show "Create New Order" button for expired', async ({
      page,
    }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=expired&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have link to create new order
      const newPaymentLink = page.locator('[data-testid="new-payment-link"]');
      await expect(newPaymentLink).toBeVisible();
      await expect(newPaymentLink).toHaveAttribute('href', '/checkout');
    });
  });

  test.describe('Bank Transfer Missing Parameters', () => {
    test('should default to pending when no status provided', async ({
      page,
    }) => {
      await page.goto('/payment/bank-transfer/callback');

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show pending state as default
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('Đang chờ xác nhận');
    });

    test('should handle missing transfer code gracefully', async ({ page }) => {
      await page.goto('/payment/bank-transfer/callback?status=pending');

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Page should still render without error
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toBeVisible();
    });

    test('should use default bank info when not provided', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=pending&transferCode=TEST123'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should show default bank details
      const bankDetails = page.locator('[data-testid="bank-details"]');
      await expect(bankDetails).toBeVisible();

      // Default bank name should be shown
      await expect(bankDetails.getByText('Vietcombank')).toBeVisible();
    });
  });

  test.describe('Bank Transfer Page Structure', () => {
    test('should have proper page structure', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=completed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Should have card layout
      const container = page.locator('.container');
      await expect(container).toBeVisible();

      // Should have status icon
      const icon = page.locator('svg').first();
      await expect(icon).toBeVisible();
    });

    test('should have success status icon (green)', async ({ page }) => {
      await page.goto(
        '/payment/bank-transfer/callback?status=completed&transactionId=BT123456'
      );

      await expect(
        page.locator('[data-testid="bank-transfer-callback-page"]')
      ).toBeVisible({ timeout: 10000 });

      // Icon should be green for success
      const greenIcon = page.locator('.text-green-500').first();
      await expect(greenIcon).toBeVisible();
    });
  });
});
