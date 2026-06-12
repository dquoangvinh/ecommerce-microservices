/**
 * VNPay Payment Flow Tests (MSW Mocked)
 *
 * Phase 7.1 of CHECKOUT_TESTING_ROADMAP.md
 *
 * Tests VNPay payment flow including:
 * - Success callback (code 00)
 * - User cancelled (code 24)
 * - Insufficient funds (code 51)
 * - Limit exceeded (code 65)
 * - Unknown error codes
 * - Missing parameters (timeout/pending)
 *
 * VNPay Response Codes Reference:
 * https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html
 */

import {
  test,
  expect,
  http,
  HttpResponse,
  passthrough,
} from 'next/experimental/testmode/playwright/msw';
import { productHandlers, mockProducts } from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// API base URL
const API_BASE = 'http://localhost:8080';

// Configure MSW handlers
test.use({
  mswHandlers: [
    [...productHandlers, passthroughHandler],
    { scope: 'test' },
  ],
});

test.describe('7.1 VNPay Flow Tests', () => {
  test.describe('VNPay Success (Code 00)', () => {
    test('should display success message for code 00', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123&vnp_Amount=50000000&vnp_TransactionNo=VNP123456'
      );

      // Page should load
      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show success title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('Thanh toán thành công');
    });

    test('should display order reference for success', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123&vnp_Amount=50000000'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show order reference
      await expect(page.getByText('ORDER123')).toBeVisible();
    });

    test('should format amount correctly for success', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123&vnp_Amount=50000000'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Amount is in VND, divided by 100 (VNPay format)
      // 50000000 / 100 = 500,000 VND
      await expect(page.getByText(/500.*000.*₫|500,000/)).toBeVisible();
    });

    test('should show "View Orders" button on success', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should have link to orders
      const ordersLink = page.locator('a[href="/orders"]');
      await expect(ordersLink).toBeVisible();
      await expect(ordersLink).toContainText(/Xem đơn hàng/i);
    });

    test('should show "Continue Shopping" button on success', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should have link to products
      const productsLink = page.locator('a[href="/products"]');
      await expect(productsLink).toBeVisible();
    });
  });

  test.describe('VNPay Cancelled (Code 24)', () => {
    test('should display cancelled message for code 24', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=24&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show cancelled title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('hủy');
    });

    test('should show retry button for cancelled payment', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=24&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should have link to checkout for retry
      const checkoutLink = page.locator('a[href="/checkout"]');
      await expect(checkoutLink).toBeVisible();
    });
  });

  test.describe('VNPay Insufficient Funds (Code 51)', () => {
    test('should display failure message for code 51', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=51&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show failure title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('thất bại');
    });

    test('should display error code 51 in description', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=51&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show error code in description
      await expect(page.getByText(/Mã lỗi: 51/)).toBeVisible();
    });
  });

  test.describe('VNPay Limit Exceeded (Code 65)', () => {
    test('should display failure message for code 65', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=65&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show failure title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('thất bại');
    });

    test('should display error code 65 in description', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=65&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show error code in description
      await expect(page.getByText(/Mã lỗi: 65/)).toBeVisible();
    });
  });

  test.describe('VNPay Unknown Error Code', () => {
    test('should handle unknown error code gracefully', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=99&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show failure title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText('thất bại');

      // Should show error code
      await expect(page.getByText(/Mã lỗi: 99/)).toBeVisible();
    });

    test('should provide retry option for unknown errors', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=99&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should have retry button
      const checkoutLink = page.locator('a[href="/checkout"]');
      await expect(checkoutLink).toBeVisible();
    });
  });

  test.describe('VNPay Timeout / No Callback (Pending)', () => {
    test('should display pending message when no response code', async ({
      page,
    }) => {
      await page.goto('/payment/vnpay/callback');

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show pending/processing title
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText(/xử lý/i);
    });

    test('should display pending with only txnRef', async ({ page }) => {
      await page.goto('/payment/vnpay/callback?vnp_TxnRef=ORDER123');

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show pending state
      const statusTitle = page.locator('[data-testid="payment-status-title"]');
      await expect(statusTitle).toContainText(/xử lý/i);

      // Should still show order reference
      await expect(page.getByText('ORDER123')).toBeVisible();
    });
  });

  test.describe('VNPay Page Structure', () => {
    test('should have proper page structure', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should have card layout
      const card = page.locator('.container');
      await expect(card).toBeVisible();

      // Should have status icon
      const icon = page.locator('svg').first();
      await expect(icon).toBeVisible();
    });

    test('should display transaction number when available', async ({ page }) => {
      await page.goto(
        '/payment/vnpay/callback?vnp_ResponseCode=00&vnp_TxnRef=ORDER123&vnp_TransactionNo=VNP789456'
      );

      await expect(page.locator('[data-testid="vnpay-callback-page"]')).toBeVisible({
        timeout: 10000,
      });

      // Should show transaction number
      await expect(page.getByText('VNP789456')).toBeVisible();
    });
  });
});
