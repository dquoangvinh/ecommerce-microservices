import { test, expect } from './fixtures/base';

test.describe('Cart and Checkout Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Add a product to cart first
    await page.goto('/products');
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    const addToCartButton = productCard.getByRole('button', { name: /add to cart/i });
    await addToCartButton.click();

    // Wait for toast to disappear
    await page.waitForTimeout(2000);
  });

  test('should display cart with added items', async ({ page }) => {
    await page.goto('/cart');

    // Check that cart is not empty
    const cartItems = page.locator('[data-testid="cart-item"]');
    await expect(cartItems.first()).toBeVisible({ timeout: 10000 });
  });

  test('should update item quantity in cart', async ({ page }) => {
    await page.goto('/cart');

    const cartItem = page.locator('[data-testid="cart-item"]').first();
    await expect(cartItem).toBeVisible({ timeout: 10000 });

    // Increase quantity
    const increaseButton = cartItem.getByRole('button', { name: /increase/i });
    if (await increaseButton.isVisible()) {
      await increaseButton.click();
      const quantityDisplay = cartItem.locator('[data-testid="quantity"]');
      await expect(quantityDisplay).toContainText('2');
    }
  });

  test('should remove item from cart', async ({ page }) => {
    await page.goto('/cart');

    const cartItem = page.locator('[data-testid="cart-item"]').first();
    await expect(cartItem).toBeVisible({ timeout: 10000 });

    // Remove item
    const removeButton = cartItem.getByRole('button', { name: /remove/i });
    if (await removeButton.isVisible()) {
      await removeButton.click();

      // Cart should be empty or item should be removed
      const emptyCart = page.locator('[data-testid="empty-cart"]');
      await expect(emptyCart).toBeVisible({ timeout: 5000 });
    }
  });

  test('should display cart totals', async ({ page }) => {
    await page.goto('/cart');

    // Check for subtotal
    const subtotal = page.locator('[data-testid="cart-subtotal"]');
    await expect(subtotal).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to checkout from cart', async ({ page }) => {
    await page.goto('/cart');

    const checkoutButton = page.getByRole('link', { name: /checkout/i });
    await expect(checkoutButton).toBeVisible({ timeout: 10000 });

    await checkoutButton.click();
    await expect(page).toHaveURL(/.*checkout/);
  });
});

test.describe('Checkout Process', () => {
  test.beforeEach(async ({ page }) => {
    // Add a product to cart first
    await page.goto('/products');
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    const addToCartButton = productCard.getByRole('button', { name: /add to cart/i });
    await addToCartButton.click();
    await page.waitForTimeout(2000);

    // Navigate to checkout
    await page.goto('/checkout');
  });

  test('should display checkout form', async ({ page }) => {
    // Check for address form
    const addressForm = page.locator('[data-testid="address-form"]');
    await expect(addressForm).toBeVisible({ timeout: 10000 });

    // Check for required fields
    await expect(page.getByLabel(/first name/i)).toBeVisible();
    await expect(page.getByLabel(/last name/i)).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/address/i)).toBeVisible();
  });

  test('should validate address form', async ({ page }) => {
    // Try to submit empty form
    const submitButton = page.getByRole('button', { name: /continue|next|place order/i });
    await submitButton.click();

    // Check for validation errors
    const errorMessage = page.locator('[data-testid="form-error"]');
    await expect(errorMessage).toBeVisible({ timeout: 5000 });
  });

  test('should fill address information', async ({ page }) => {
    // Fill address form
    await page.getByLabel(/first name/i).fill('John');
    await page.getByLabel(/last name/i).fill('Doe');
    await page.getByLabel(/email/i).fill('john.doe@example.com');
    await page.getByLabel(/phone/i).fill('+1234567890');
    await page.getByLabel(/address/i).fill('123 Main St');
    await page.getByLabel(/city/i).fill('New York');
    await page.getByLabel(/state/i).fill('NY');
    await page.getByLabel(/zip|postal/i).fill('10001');

    // Submit form
    const continueButton = page.getByRole('button', { name: /continue|next/i });
    await continueButton.click();

    // Should proceed to payment step
    const paymentSection = page.locator('[data-testid="payment-section"]');
    await expect(paymentSection).toBeVisible({ timeout: 10000 });
  });

  test('should display order summary', async ({ page }) => {
    const orderSummary = page.locator('[data-testid="order-summary"]');
    await expect(orderSummary).toBeVisible({ timeout: 10000 });

    // Check for total
    await expect(page.locator('[data-testid="order-total"]')).toBeVisible();
  });
});

/**
 * Authentication tests moved to auth.spec.ts
 * Phone + OTP is now the primary login method (following Vietnamese e-commerce patterns)
 */
