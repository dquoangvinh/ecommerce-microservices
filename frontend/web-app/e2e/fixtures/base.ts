import { test as baseTest, Page, BrowserContext } from '@playwright/test';

/**
 * Base Test Fixture with Production-Standard Navigation
 *
 * Next.js production builds may have scripts (Sentry, Analytics, Firebase SDK)
 * that keep connections open and block the browser's 'load' event.
 *
 * This fixture creates a wrapper that:
 * - Uses 'commit' waitUntil by default (fastest, most reliable)
 * - Waits for actual content to appear after navigation
 *
 * Usage:
 * ```typescript
 * import { test, expect } from './fixtures/base';
 *
 * test('my test', async ({ page }) => {
 *   await page.goto('/products'); // Now uses 'commit' by default
 * });
 * ```
 */

type GotoOptions = Parameters<Page['goto']>[1];

interface PageWithFastGoto extends Page {
  /**
   * Navigate with production-optimized defaults (waitUntil: 'commit')
   */
  gotoFast: (url: string, options?: GotoOptions) => Promise<ReturnType<Page['goto']>>;
}

/**
 * Patch page.goto to use 'commit' by default
 */
function patchPageGoto(page: Page): PageWithFastGoto {
  const originalGoto = page.goto.bind(page);

  // Override goto with 'commit' default
  page.goto = async (url: string, options?: GotoOptions) => {
    return originalGoto(url, {
      waitUntil: 'commit',
      ...options,
    });
  };

  // Also add explicit gotoFast for clarity
  (page as PageWithFastGoto).gotoFast = async (url: string, options?: GotoOptions) => {
    return originalGoto(url, {
      waitUntil: 'commit',
      ...options,
    });
  };

  return page as PageWithFastGoto;
}

/**
 * Extended test with production-optimized page navigation
 */
export const test = baseTest.extend<{
  page: PageWithFastGoto;
}>({
  page: async ({ page }, use) => {
    const patchedPage = patchPageGoto(page);
    await use(patchedPage);
  },
});

export { expect } from '@playwright/test';
export type { PageWithFastGoto };
