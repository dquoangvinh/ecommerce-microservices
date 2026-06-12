import { test, expect } from './fixtures/base';

test.describe('Home Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display the page title', async ({ page }) => {
    await expect(page).toHaveTitle(/E-Commerce/);
  });

  test('should display header navigation', async ({ page }) => {
    const header = page.locator('header');
    await expect(header).toBeVisible();

    // Check for navigation links
    await expect(page.getByRole('link', { name: /products/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /categories/i })).toBeVisible();
  });

  test('should display footer', async ({ page }) => {
    const footer = page.locator('footer');
    await expect(footer).toBeVisible();
  });

  test('should navigate to products page', async ({ page }) => {
    await page.getByRole('link', { name: /products/i }).click();
    await expect(page).toHaveURL(/.*products/);
  });

  test('should display featured products section', async ({ page }) => {
    const featuredSection = page.locator('section').filter({ hasText: /featured/i });
    await expect(featuredSection).toBeVisible();
  });

  test('should be responsive on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    // Header should still be visible
    const header = page.locator('header');
    await expect(header).toBeVisible();

    // Mobile menu toggle should be visible
    const menuToggle = page.getByRole('button', { name: /menu/i });
    await expect(menuToggle).toBeVisible();
  });
});
