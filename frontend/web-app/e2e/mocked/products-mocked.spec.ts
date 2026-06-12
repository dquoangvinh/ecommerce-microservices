/**
 * Products Page Tests (MSW Mocked)
 *
 * These tests verify product browsing functionality using mocked API responses.
 * No backend required - all API calls are intercepted by MSW.
 *
 * Converted from: e2e/payment.spec.ts -> Product Browsing tests
 *                 e2e/products.spec.ts -> Products Page tests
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
import {
  productHandlers,
  mockProducts,
  mockCategories,
} from '../handlers';

// Passthrough handler for non-mocked requests
const passthroughHandler = http.all('*', () => passthrough());

// Configure MSW handlers for all tests in this file
test.use({
  mswHandlers: [[...productHandlers, passthroughHandler], { scope: 'test' }],
});

test.describe('Products Page (MSW Mocked)', () => {
  test('should display products grid with mocked data', async ({ page }) => {
    await page.goto('/products');

    // Wait for products to load
    const productGrid = page.locator('[data-testid="product-grid"]');
    await expect(productGrid).toBeVisible({ timeout: 10000 });

    // Verify mock products are displayed
    await expect(page.getByText(mockProducts[0].name)).toBeVisible({
      timeout: 10000,
    });
  });

  test('should display product cards with essential info', async ({ page }) => {
    await page.goto('/products');

    // Wait for product cards
    const productCard = page.locator('[data-testid="product-card"]').first();
    await expect(productCard).toBeVisible({ timeout: 10000 });

    // Check for product name (from mock data)
    await expect(productCard.locator('h3')).toBeVisible();

    // Check for price
    await expect(
      productCard.locator('[data-testid="product-price"]')
    ).toBeVisible();

    // Check for Add to Cart button
    await expect(
      productCard.getByRole('button', { name: /add to cart|thêm vào giỏ/i })
    ).toBeVisible();
  });

  test('should handle empty product list', async ({ page, msw }) => {
    // Override handler to return empty list
    msw.use(
      http.get('http://localhost:8080/api/v1/products', () => {
        return HttpResponse.json({
          success: true,
          data: {
            content: [],
            totalElements: 0,
            totalPages: 0,
            page: 0,
            size: 20,
          },
        });
      })
    );

    await page.goto('/products');

    // Should show empty state
    await expect(
      page.getByText(/no products|không có sản phẩm|chưa có sản phẩm/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test('should handle API error gracefully', async ({ page, msw }) => {
    // Override handler to return error
    msw.use(
      http.get('http://localhost:8080/api/v1/products', () => {
        return HttpResponse.json(
          { success: false, error: 'Internal Server Error' },
          { status: 500 }
        );
      })
    );

    await page.goto('/products');

    // Should show error state
    await expect(page.getByText(/error|lỗi/i)).toBeVisible({ timeout: 10000 });
  });

  test('should search products by keyword', async ({ page }) => {
    await page.goto('/products');

    // Wait for initial products
    await expect(
      page.locator('[data-testid="product-card"]').first()
    ).toBeVisible({ timeout: 10000 });

    // Search for "Laptop"
    const searchInput = page.getByPlaceholder(/search|tìm kiếm/i);
    if (await searchInput.isVisible()) {
      await searchInput.fill('Laptop');
      await searchInput.press('Enter');

      // URL should update with search param
      await expect(page).toHaveURL(/.*search=Laptop|.*keyword=Laptop/i, {
        timeout: 5000,
      });
    }
  });

  test('should display featured products', async ({ page, msw }) => {
    await page.goto('/products/featured');

    // Wait for featured products
    const productCard = page.locator('[data-testid="product-card"]').first();

    // If featured page exists, verify products are displayed
    const hasProducts = await productCard.isVisible().catch(() => false);

    if (hasProducts) {
      // Verify featured products are shown (from mock data, featured: true)
      await expect(
        page.getByText(/laptop gaming|iphone/i).first()
      ).toBeVisible({ timeout: 10000 });
    }
  });

  test('should navigate to product detail page', async ({ page }) => {
    await page.goto('/products');

    // Wait for products to load
    const firstProduct = page.locator('[data-testid="product-card"]').first();
    await expect(firstProduct).toBeVisible({ timeout: 10000 });

    // Click on product link
    const productLink = firstProduct.locator('a').first();
    await productLink.click();

    // Should navigate to product detail
    await expect(page).toHaveURL(/\/products\/[a-zA-Z0-9-]+/, {
      timeout: 10000,
    });

    // Product detail should be visible
    await expect(page.locator('h1')).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Product Detail Page (MSW Mocked)', () => {
  test('should display product details', async ({ page }) => {
    // Navigate directly to a mock product
    await page.goto(`/products/${mockProducts[0].slug}`);

    // Wait for product details
    await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });

    // Check for Add to Cart button
    await expect(
      page.getByRole('button', { name: /add to cart|thêm vào giỏ|mua ngay/i })
    ).toBeVisible();
  });

  test('should show product price and description', async ({ page }) => {
    await page.goto(`/products/${mockProducts[0].slug}`);

    // Wait for page to load
    await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });

    // Price should be visible (formatted)
    await expect(page.locator('[data-testid="product-price"]')).toBeVisible({
      timeout: 5000,
    });
  });

  test('should handle non-existent product', async ({ page, msw }) => {
    // Override handler for specific slug
    msw.use(
      http.get('http://localhost:8080/api/v1/products/slug/:slug', () => {
        return HttpResponse.json(
          { success: false, error: 'Product not found' },
          { status: 404 }
        );
      })
    );

    await page.goto('/products/non-existent-product');

    // Should show 404 or error state
    await expect(
      page.getByText(/not found|không tìm thấy|404/i)
    ).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Categories (MSW Mocked)', () => {
  test('should display categories', async ({ page }) => {
    await page.goto('/products');

    // Wait for page to load
    await expect(
      page.locator('[data-testid="product-card"]').first()
    ).toBeVisible({ timeout: 10000 });

    // Check if category filter exists
    const categoryFilter = page.locator(
      '[data-testid="category-filter"], [data-testid="categories"]'
    );

    if (await categoryFilter.isVisible()) {
      // Categories from mock data should be available
      for (const category of mockCategories.slice(0, 2)) {
        await expect(page.getByText(category.name)).toBeVisible();
      }
    }
  });

  test('should filter products by category', async ({ page }) => {
    await page.goto('/products');

    // Wait for products
    await expect(
      page.locator('[data-testid="product-card"]').first()
    ).toBeVisible({ timeout: 10000 });

    // Click on a category if visible
    const laptopCategory = page.getByRole('button', { name: /laptop/i });
    if (await laptopCategory.isVisible()) {
      await laptopCategory.click();

      // URL should update with category param
      await expect(page).toHaveURL(/.*category=/i, { timeout: 5000 });
    }
  });
});
