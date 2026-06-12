import { test, expect } from './fixtures/base';

test.describe('Products Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/products');
  });

  test('should display products grid', async ({ page }) => {
    // Wait for products to load
    const productGrid = page.locator('[data-testid="product-grid"]');
    await expect(productGrid).toBeVisible({ timeout: 10000 });
  });

  test('should display product cards with essential info', async ({ page }) => {
    // Wait for at least one product card
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    // Check for product name
    await expect(productCard.locator('h3')).toBeVisible();

    // Check for price
    await expect(productCard.locator('[data-testid="product-price"]')).toBeVisible();

    // Check for Add to Cart button
    await expect(productCard.getByRole('button', { name: /add to cart/i })).toBeVisible();
  });

  test('should filter products by category', async ({ page }) => {
    // Click on a category filter
    const categoryFilter = page.getByRole('button', { name: /electronics/i });
    if (await categoryFilter.isVisible()) {
      await categoryFilter.click();
      await expect(page).toHaveURL(/.*category=electronics/);
    }
  });

  test('should sort products by price', async ({ page }) => {
    // Open sort dropdown
    const sortDropdown = page.getByRole('combobox', { name: /sort/i });
    if (await sortDropdown.isVisible()) {
      await sortDropdown.click();
      await page.getByRole('option', { name: /price: low to high/i }).click();
      await expect(page).toHaveURL(/.*sort=price_asc/);
    }
  });

  test('should search for products', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/search/i);
    if (await searchInput.isVisible()) {
      await searchInput.fill('laptop');
      await searchInput.press('Enter');
      await expect(page).toHaveURL(/.*search=laptop/);
    }
  });

  test('should paginate through products', async ({ page }) => {
    const nextButton = page.getByRole('button', { name: /next/i });
    if (await nextButton.isVisible() && await nextButton.isEnabled()) {
      await nextButton.click();
      await expect(page).toHaveURL(/.*page=2/);
    }
  });

  test('should navigate to product detail', async ({ page }) => {
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    // Click on product name or image
    const productLink = productCard.locator('a').first();
    await productLink.click();

    await expect(page).toHaveURL(/.*products\/.+/);
  });

  test('should add product to cart', async ({ page }) => {
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    const addToCartButton = productCard.getByRole('button', { name: /add to cart/i });
    await addToCartButton.click();

    // Check for success toast or cart update
    const toast = page.locator('[data-testid="toast"]');
    await expect(toast).toContainText(/added to cart/i, { timeout: 5000 });
  });
});

test.describe('Product Detail Page', () => {
  test('should display product details', async ({ page }) => {
    // Navigate to a product detail page
    await page.goto('/products');
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    const productLink = productCard.locator('a').first();
    await productLink.click();

    // Check for product details
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByRole('button', { name: /add to cart/i })).toBeVisible();
  });

  test('should display product images', async ({ page }) => {
    await page.goto('/products');
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    const productLink = productCard.locator('a').first();
    await productLink.click();

    // Check for main product image
    const productImage = page.locator('[data-testid="product-image"]');
    await expect(productImage).toBeVisible();
  });

  test('should update quantity', async ({ page }) => {
    await page.goto('/products');
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    const productLink = productCard.locator('a').first();
    await productLink.click();

    // Find quantity controls
    const increaseButton = page.getByRole('button', { name: /increase/i });
    if (await increaseButton.isVisible()) {
      await increaseButton.click();
      const quantityInput = page.locator('[data-testid="quantity-input"]');
      await expect(quantityInput).toHaveValue('2');
    }
  });
});
