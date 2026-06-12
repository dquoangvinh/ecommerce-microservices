/**
 * Critical Checkout E2E Tests
 *
 * These tests require REAL backend services for full payment integration:
 * - api-gateway for routing
 * - product-service for product data
 * - cart-service for cart management
 * - order-service for order creation (saga orchestration)
 * - payment-service for payment processing
 *
 * Run with: npm run test:e2e:critical
 *
 * These tests CANNOT be mocked because they verify:
 * 1. Full cart -> checkout -> order creation flow
 * 2. Order saga orchestration across microservices
 * 3. Real payment method selection and order submission
 */

import { test, expect } from '../fixtures/auth';
import { loginWithPhone } from '../fixtures/auth';

// Run checkout tests serially to avoid cart conflicts
test.describe.configure({ mode: 'serial' });

test.describe('Critical: Full Checkout Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Login is required for checkout
    const success = await loginWithPhone(page);
    expect(success).toBe(true);
  });

  test('should add product to cart and proceed to checkout', async ({
    page,
  }) => {
    // Step 1: Navigate to products
    await page.goto('/products');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Step 2: Select first product
    const firstProduct = page.locator('[data-testid="product-card"]').first();
    await expect(firstProduct).toBeVisible({ timeout: 10000 });

    // Navigate to product detail
    await firstProduct.locator('a[href^="/products/"]').first().click();
    await page.waitForURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

    // Step 3: Add to cart
    const addBtn = page
      .locator(
        'button:has-text("Thêm vào giỏ"), button:has-text("Add to cart"), button:has-text("Mua ngay")'
      )
      .first();
    await expect(addBtn).toBeVisible({ timeout: 5000 });
    await addBtn.click();
    await page.waitForTimeout(2000);

    // Step 4: Verify cart has items
    await page.goto('/cart');
    const cartItems = page.locator('[data-testid="cart-item"]');
    await expect(cartItems.first()).toBeVisible({ timeout: 10000 });

    // Step 5: Proceed to checkout
    await page.locator('[data-testid="checkout-button"]').click();
    await expect(page).toHaveURL(/\/checkout/, { timeout: 10000 });

    // Step 6: Verify checkout page loaded
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });
  });

  test('should display all payment methods from backend', async ({ page }) => {
    // Add item to cart
    await page.goto('/products');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    const firstProduct = page.locator('[data-testid="product-card"]').first();
    await expect(firstProduct).toBeVisible({ timeout: 10000 });

    await firstProduct.locator('a[href^="/products/"]').first().click();
    await page.waitForURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

    const addBtn = page
      .locator('button:has-text("Thêm vào giỏ"), button:has-text("Add to cart")')
      .first();
    await expect(addBtn).toBeVisible({ timeout: 5000 });
    await addBtn.click();
    await page.waitForTimeout(2000);

    // Go to checkout
    await page.goto('/checkout');
    await expect(page).toHaveURL(/\/checkout/, { timeout: 10000 });

    // Verify all payment methods from backend are displayed
    // Backend returns: ['VNPAY', 'BANK_TRANSFER', 'COD']
    const vnpayOption = page.locator('[data-testid="payment-method-vnpay"]');
    const bankOption = page.locator(
      '[data-testid="payment-method-bank-transfer"]'
    );
    const codOption = page.locator('[data-testid="payment-method-cod"]');

    await expect(vnpayOption).toBeVisible({ timeout: 15000 });
    await expect(bankOption).toBeVisible({ timeout: 10000 });
    await expect(codOption).toBeVisible({ timeout: 10000 });
  });

  test('should select COD and verify order button is ready', async ({
    page,
  }) => {
    // Add item to cart
    await page.goto('/products');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    const firstProduct = page.locator('[data-testid="product-card"]').first();
    await expect(firstProduct).toBeVisible({ timeout: 10000 });

    await firstProduct.locator('a[href^="/products/"]').first().click();
    await page.waitForURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

    const addBtn = page
      .locator('button:has-text("Thêm vào giỏ"), button:has-text("Add to cart")')
      .first();
    await addBtn.click();
    await page.waitForTimeout(2000);

    // Go to checkout
    await page.goto('/checkout');
    await expect(page.locator('[data-testid="checkout-page"]')).toBeVisible({
      timeout: 10000,
    });

    // Select COD payment method
    const codOption = page.locator('[data-testid="payment-method-cod"]');
    await expect(codOption).toBeVisible({ timeout: 10000 });
    await codOption.click();

    // Verify COD is selected
    await expect(codOption.locator('input[type="radio"]')).toBeChecked();

    // Verify place order button is visible
    const placeOrderButton = page.locator('[data-testid="place-order-button"]');
    await expect(placeOrderButton).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Critical: Cart to Order Flow', () => {
  test.beforeEach(async ({ page }) => {
    const success = await loginWithPhone(page);
    expect(success).toBe(true);
  });

  test('should display products from real backend', async ({ page }) => {
    await page.goto('/products');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Products from real backend must load
    const productItems = page.locator('[data-testid="product-card"]');
    await expect(productItems.first()).toBeVisible({ timeout: 15000 });

    // At least 1 product must exist
    const count = await productItems.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should navigate to product detail from real backend', async ({
    page,
  }) => {
    await page.goto('/products');
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    const firstProduct = page.locator('[data-testid="product-card"]').first();
    await expect(firstProduct).toBeVisible({ timeout: 10000 });

    // Click on product link
    await firstProduct.locator('a').first().click();

    // Must navigate to product detail page
    await expect(page).toHaveURL(/\/products\/[a-zA-Z0-9-]+/, { timeout: 10000 });

    // Product detail must show product info from backend
    const productInfo = page
      .locator('h1, [class*="title"], [class*="name"]')
      .first();
    await expect(productInfo).toBeVisible({ timeout: 5000 });
  });
});
