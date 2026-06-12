/**
 * Common E2E Test Helpers
 *
 * Reusable functions for E2E tests to reduce code duplication.
 * These helpers follow the DRY principle extracted per Phase 5 of E2E_TESTING_ROADMAP.md.
 *
 * @see docs/E2E_TESTING_ROADMAP.md - Phase 5
 */

import { Page, expect } from '@playwright/test';

/**
 * Add a product to cart from the products page
 *
 * @param page - Playwright page object
 * @param productIndex - Index of product to add (default: 0 = first product)
 * @returns Promise<void>
 *
 * @example
 * ```typescript
 * await addProductToCart(page);
 * await addProductToCart(page, 2); // Add third product
 * ```
 */
export async function addProductToCart(
  page: Page,
  productIndex: number = 0
): Promise<void> {
  // Navigate to products page if not already there
  if (!page.url().includes('/products')) {
    await page.goto('/products');
  }

  // Wait for products to load
  await page.waitForLoadState('networkidle', { timeout: 15000 });

  // Find the product card
  const productCard = page.locator('[data-testid="product-card"]').nth(productIndex);
  await expect(productCard).toBeVisible({ timeout: 10000 });

  // Click on the product to go to detail page
  await productCard.locator('a[href^="/products/"]').first().click();
  await page.waitForURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

  // Find and click add to cart button
  const addBtn = page
    .locator('button:has-text("Thêm vào giỏ"), button:has-text("Add to cart"), button:has-text("Mua ngay")')
    .first();
  await expect(addBtn).toBeVisible({ timeout: 5000 });
  await addBtn.click();

  // Wait for cart update (toast notification or cart count change)
  await page.waitForTimeout(2000);
}

/**
 * Navigate to checkout page with items in cart
 *
 * @param page - Playwright page object
 * @param addProduct - Whether to add a product first (default: true)
 * @returns Promise<void>
 *
 * @example
 * ```typescript
 * await goToCheckout(page); // Adds product and goes to checkout
 * await goToCheckout(page, false); // Goes to checkout without adding product
 * ```
 */
export async function goToCheckout(
  page: Page,
  addProduct: boolean = true
): Promise<void> {
  if (addProduct) {
    await addProductToCart(page);
  }

  // Navigate to cart first
  await page.goto('/cart');
  await page.waitForLoadState('networkidle', { timeout: 10000 });

  // Verify cart has items
  const cartItems = page.locator('[data-testid="cart-item"]');
  await expect(cartItems.first()).toBeVisible({ timeout: 10000 });

  // Click checkout button
  const checkoutBtn = page.locator('[data-testid="checkout-button"]');
  await checkoutBtn.click();

  // Wait for checkout page
  await expect(page).toHaveURL(/\/checkout/, { timeout: 10000 });
  await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({ timeout: 10000 });
}

/**
 * Navigate to cart page and verify it has items
 *
 * @param page - Playwright page object
 * @param addProduct - Whether to add a product first (default: true)
 * @returns Promise<number> - Number of items in cart
 *
 * @example
 * ```typescript
 * const itemCount = await goToCart(page);
 * ```
 */
export async function goToCart(
  page: Page,
  addProduct: boolean = true
): Promise<number> {
  if (addProduct) {
    await addProductToCart(page);
  }

  // Navigate to cart
  await page.goto('/cart');
  await page.waitForLoadState('networkidle', { timeout: 10000 });

  // Count items
  const cartItems = page.locator('[data-testid="cart-item"]');
  const count = await cartItems.count();

  return count;
}

/**
 * Select a payment method on checkout page
 *
 * @param page - Playwright page object
 * @param method - Payment method to select ('vnpay' | 'bank-transfer' | 'cod')
 * @returns Promise<void>
 *
 * @example
 * ```typescript
 * await selectPaymentMethod(page, 'cod');
 * ```
 */
export async function selectPaymentMethod(
  page: Page,
  method: 'vnpay' | 'bank-transfer' | 'cod'
): Promise<void> {
  const paymentOption = page.locator(`[data-testid="payment-method-${method}"]`);
  await expect(paymentOption).toBeVisible({ timeout: 10000 });
  await paymentOption.click();

  // Verify selection
  await expect(paymentOption.locator('input[type="radio"]')).toBeChecked();
}

/**
 * Wait for checkout page to fully load
 *
 * @param page - Playwright page object
 * @returns Promise<void>
 */
export async function waitForCheckoutPage(page: Page): Promise<void> {
  await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({ timeout: 10000 });

  // Wait for payment methods to load
  const paymentSection = page.locator('[data-testid*="payment"]').first();
  await expect(paymentSection).toBeVisible({ timeout: 10000 });
}

/**
 * Navigate to orders page
 *
 * @param page - Playwright page object
 * @returns Promise<void>
 */
export async function goToOrders(page: Page): Promise<void> {
  await page.goto('/orders');
  await page.waitForLoadState('networkidle', { timeout: 15000 });
}

/**
 * Navigate to a specific order detail page
 *
 * @param page - Playwright page object
 * @param orderId - Order ID to view
 * @returns Promise<void>
 */
export async function goToOrderDetail(page: Page, orderId: string): Promise<void> {
  await page.goto(`/orders/${orderId}`);
  await page.waitForLoadState('networkidle', { timeout: 15000 });
}

/**
 * Generate VNPay callback URL with parameters
 *
 * @param params - VNPay callback parameters
 * @returns Callback URL string
 *
 * @example
 * ```typescript
 * const url = generateVnpayCallbackUrl({ responseCode: '00', txnRef: 'TEST123' });
 * await page.goto(url);
 * ```
 */
export function generateVnpayCallbackUrl(params: {
  responseCode: string;
  txnRef?: string;
  amount?: number;
}): string {
  const searchParams = new URLSearchParams();
  searchParams.set('vnp_ResponseCode', params.responseCode);
  if (params.txnRef) searchParams.set('vnp_TxnRef', params.txnRef);
  if (params.amount) searchParams.set('vnp_Amount', String(params.amount * 100)); // VNPay uses amount * 100
  return `/payment/vnpay/callback?${searchParams.toString()}`;
}

/**
 * Generate Bank Transfer callback URL with parameters
 *
 * @param params - Bank Transfer callback parameters
 * @returns Callback URL string
 *
 * @example
 * ```typescript
 * const url = generateBankTransferCallbackUrl({ status: 'completed', transactionId: 'BT123' });
 * await page.goto(url);
 * ```
 */
export function generateBankTransferCallbackUrl(params: {
  status: 'completed' | 'success' | 'pending' | 'failed' | 'expired';
  transactionId?: string;
  transferCode?: string;
  amount?: number;
}): string {
  const searchParams = new URLSearchParams();
  searchParams.set('status', params.status);
  if (params.transactionId) searchParams.set('transactionId', params.transactionId);
  if (params.transferCode) searchParams.set('transferCode', params.transferCode);
  if (params.amount) searchParams.set('amount', String(params.amount));
  return `/payment/bank-transfer/callback?${searchParams.toString()}`;
}
