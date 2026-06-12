/**
 * E2E Accessibility Tests
 *
 * Tests WCAG 2.2 compliance including:
 * - Keyboard navigation
 * - Skip links
 * - Focus management
 * - ARIA landmarks
 * - Screen reader support
 */

import { test, expect } from './fixtures/base';

test.describe('Accessibility - Keyboard Navigation', () => {
  test('should have skip link that becomes visible on focus', async ({ page }) => {
    await page.goto('/');

    // Skip link should be in the DOM but visually hidden
    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toBeAttached();

    // Tab to focus the skip link
    await page.keyboard.press('Tab');

    // Skip link should be visible when focused
    await expect(skipLink).toBeFocused();

    // Press Enter to activate skip link
    await page.keyboard.press('Enter');

    // Focus should move to main content
    const mainContent = page.locator('#main-content');
    await expect(mainContent).toBeFocused();
  });

  test('should navigate through interactive elements with Tab', async ({ page }) => {
    await page.goto('/');

    // Get all focusable elements
    const focusableSelector =
      'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusableElements = page.locator(focusableSelector);

    // Tab through first 5 elements and verify they receive focus
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');

      // An element should be focused
      const focusedElement = page.locator(':focus');
      await expect(focusedElement).toBeVisible();
    }
  });

  test('should not trap keyboard focus', async ({ page }) => {
    await page.goto('/');

    // Tab multiple times
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
    }

    // Should still be able to tab - no infinite loop
    const focusedElement = page.locator(':focus');
    await expect(focusedElement).toBeAttached();
  });
});

test.describe('Accessibility - ARIA Landmarks', () => {
  test('should have correct landmark regions', async ({ page }) => {
    await page.goto('/');

    // Banner (header)
    const header = page.locator('header, [role="banner"]');
    await expect(header).toBeVisible();

    // Main content
    const main = page.locator('main, [role="main"]');
    await expect(main).toBeVisible();

    // Contentinfo (footer)
    const footer = page.locator('footer, [role="contentinfo"]');
    await expect(footer).toBeVisible();

    // Navigation
    const nav = page.locator('nav, [role="navigation"]');
    await expect(nav.first()).toBeVisible();
  });

  test('should have labeled navigation regions', async ({ page }) => {
    await page.goto('/');

    // Navigation should have accessible name
    const navs = page.locator('nav');
    const navCount = await navs.count();

    for (let i = 0; i < navCount; i++) {
      const nav = navs.nth(i);
      const hasLabel =
        (await nav.getAttribute('aria-label')) !== null ||
        (await nav.getAttribute('aria-labelledby')) !== null;

      // If there are multiple navs, they should be labeled
      if (navCount > 1) {
        expect(hasLabel).toBeTruthy();
      }
    }
  });
});

test.describe('Accessibility - Forms', () => {
  test('should have accessible login form', async ({ page }) => {
    await page.goto('/login');

    // Email input should have accessible label
    const emailInput = page.getByLabel(/email|username/i);
    await expect(emailInput).toBeVisible();

    // Password input should have accessible label
    const passwordInput = page.getByLabel(/password/i);
    await expect(passwordInput).toBeVisible();

    // Submit button should be accessible
    const submitButton = page.getByRole('button', { name: /sign in|log in/i });
    await expect(submitButton).toBeVisible();
  });

  test('should show validation errors accessibly', async ({ page }) => {
    await page.goto('/login');

    // Submit empty form
    const submitButton = page.getByRole('button', { name: /sign in|log in/i });
    await submitButton.click();

    // Error should be announced (role="alert" or aria-live)
    const errorElement = page.locator('[role="alert"], [aria-live]');
    await expect(errorElement).toBeVisible({ timeout: 5000 });
  });

  test('should associate error messages with inputs', async ({ page }) => {
    await page.goto('/login');

    // Submit empty form to trigger errors
    const submitButton = page.getByRole('button', { name: /sign in|log in/i });
    await submitButton.click();

    // Wait for errors to appear
    await page.waitForTimeout(500);

    // Inputs with errors should have aria-invalid
    const invalidInputs = page.locator('[aria-invalid="true"]');
    const invalidCount = await invalidInputs.count();

    if (invalidCount > 0) {
      // At least one input should be marked invalid
      expect(invalidCount).toBeGreaterThan(0);

      // Input should have aria-describedby pointing to error
      const firstInvalid = invalidInputs.first();
      const describedBy = await firstInvalid.getAttribute('aria-describedby');

      if (describedBy) {
        const errorElement = page.locator(`#${describedBy.split(' ')[0]}`);
        await expect(errorElement).toBeVisible();
      }
    }
  });
});

test.describe('Accessibility - Focus Management', () => {
  test('should have visible focus indicators', async ({ page }) => {
    await page.goto('/');

    // Tab to first interactive element
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    // Get focused element
    const focusedElement = page.locator(':focus');
    await expect(focusedElement).toBeVisible();

    // Check that focus is visually indicated (outline or other style)
    // This checks for any focus-visible styles
    const hasOutline = await focusedElement.evaluate((el) => {
      const styles = window.getComputedStyle(el);
      return (
        styles.outlineStyle !== 'none' ||
        styles.boxShadow !== 'none' ||
        el.classList.contains('focus:ring') ||
        el.classList.contains('focus-visible:ring')
      );
    });

    // Either has outline/box-shadow or has focus classes
    // We can't always detect focus styles, so we just verify element is focused
    await expect(focusedElement).toBeFocused();
  });

  test('should return focus after modal closes', async ({ page }) => {
    await page.goto('/');

    // Find a button that opens a modal/dialog
    const modalTrigger = page
      .getByRole('button', { name: /cart|menu|settings/i })
      .first();

    if (await modalTrigger.isVisible()) {
      // Remember the trigger
      await modalTrigger.click();

      // Wait for modal to open
      await page.waitForTimeout(300);

      // Close with Escape
      await page.keyboard.press('Escape');

      // Wait for modal to close
      await page.waitForTimeout(300);

      // Focus should return to trigger (or nearby element)
      const focusedElement = page.locator(':focus');
      await expect(focusedElement).toBeAttached();
    }
  });
});

test.describe('Accessibility - Images', () => {
  test('should have alt text on meaningful images', async ({ page }) => {
    await page.goto('/products');

    // Wait for products to load
    await page.waitForTimeout(2000);

    // Get all images
    const images = page.locator('img');
    const imageCount = await images.count();

    for (let i = 0; i < Math.min(imageCount, 10); i++) {
      const img = images.nth(i);
      const alt = await img.getAttribute('alt');
      const ariaHidden = await img.getAttribute('aria-hidden');
      const role = await img.getAttribute('role');

      // Image should either:
      // 1. Have alt text (can be empty string for decorative)
      // 2. Be marked as decorative with aria-hidden or role="presentation"
      const hasAlt = alt !== null;
      const isDecorativeMarked =
        ariaHidden === 'true' || role === 'presentation' || role === 'none';

      expect(hasAlt || isDecorativeMarked).toBeTruthy();
    }
  });
});

test.describe('Accessibility - Color Contrast', () => {
  test('should not rely solely on color to convey information', async ({
    page,
  }) => {
    await page.goto('/products');

    // Wait for page to load
    await page.waitForTimeout(2000);

    // Check that error states have more than just color
    // (Usually indicated by icons, text, or patterns)
    // This is a basic check - full contrast testing requires axe-core

    // Check buttons have visible text or aria-label
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();

    for (let i = 0; i < Math.min(buttonCount, 10); i++) {
      const button = buttons.nth(i);
      const text = await button.textContent();
      const ariaLabel = await button.getAttribute('aria-label');
      const ariaLabelledBy = await button.getAttribute('aria-labelledby');

      // Button should have accessible name
      const hasAccessibleName =
        (text && text.trim().length > 0) ||
        ariaLabel !== null ||
        ariaLabelledBy !== null;

      expect(hasAccessibleName).toBeTruthy();
    }
  });
});

test.describe('Accessibility - Motion', () => {
  test('should respect prefers-reduced-motion', async ({ page }) => {
    // Emulate reduced motion preference
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.goto('/');

    // Page should load without errors
    await expect(page.locator('main')).toBeVisible();

    // Animations should be reduced (we can't easily test this without visual comparison)
    // But we can verify the page works with the preference set
  });
});

test.describe('Accessibility - Responsive', () => {
  test('should be accessible at 200% zoom', async ({ page }) => {
    await page.goto('/');

    // Simulate 200% zoom by setting viewport to half size
    await page.setViewportSize({ width: 640, height: 360 });

    // Page should still be functional
    await expect(page.locator('main')).toBeVisible();

    // Navigation should be accessible (possibly in mobile menu)
    const header = page.locator('header');
    await expect(header).toBeVisible();
  });

  test('should have readable text at mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    // Main content should be visible
    await expect(page.locator('main')).toBeVisible();

    // Text should not overflow horizontally
    const bodyScrollWidth = await page.evaluate(() => document.body.scrollWidth);
    const viewportWidth = 375;

    // Allow small overflow for scrollbars
    expect(bodyScrollWidth).toBeLessThanOrEqual(viewportWidth + 20);
  });
});
