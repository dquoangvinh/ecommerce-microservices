import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for E2E tests.
 * See https://playwright.dev/docs/test-configuration
 *
 * Next.js testProxy is enabled in next.config.ts (experimental.testProxy: true)
 * For MSW-mocked tests, import from 'next/experimental/testmode/playwright/msw'
 * instead of '@playwright/test'. See e2e/mocked/ for examples.
 *
 * Docs: https://github.com/vercel/next.js/tree/canary/packages/next/src/experimental/testmode
 *
 * Test Categories:
 * - e2e/critical/  - Real E2E tests (requires backend + Firebase Emulator)
 * - e2e/mocked/    - MSW-mocked tests (no backend needed, fast, parallel)
 * - e2e/*.spec.ts  - Legacy tests (will be migrated to critical/ or mocked/)
 *
 * Usage:
 *   npm run test:e2e:critical  # Run critical E2E tests (serial, requires backend)
 *   npm run test:e2e:mocked    # Run MSW-mocked tests (parallel, no backend)
 *   npm run test:e2e:all       # Run all E2E tests
 *   npm run test:e2e           # Alias for test:e2e:all
 *
 * Prerequisites for critical tests:
 * - api-gateway on port 8080
 * - user-service on port 8081
 * - PostgreSQL, Redis, etc.
 * - Firebase Auth Emulator (auto-started by Playwright)
 *
 * Prerequisites for mocked tests:
 * - Next.js dev server only (auto-started by Playwright)
 */

// Determine test mode from environment or CLI args
const TEST_MODE = process.env.TEST_MODE || 'all'; // 'critical' | 'mocked' | 'all'

export default defineConfig({
  // Test directory
  testDir: './e2e',

  // Run tests in parallel (can be overridden per project)
  fullyParallel: TEST_MODE === 'mocked',

  // Fail the build on CI if you accidentally left test.only in the source code
  forbidOnly: !!process.env.CI,

  // Retry on CI only
  retries: process.env.CI ? 2 : 0,

  // Number of workers - serial for critical, parallel for mocked
  workers: TEST_MODE === 'critical' ? 1 : process.env.CI ? 1 : undefined,

  // Reporter
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['list'],
  ],

  // Shared settings for all tests
  use: {
    // Base URL
    baseURL: process.env.BASE_URL || 'http://localhost:3000',

    // Collect trace when retrying the failed test
    trace: 'on-first-retry',

    // Take screenshot on failure
    screenshot: 'only-on-failure',

    // Record video on failure
    video: 'on-first-retry',

    // Browser settings
    headless: true,
    viewport: { width: 1280, height: 720 },

    // Timeouts
    actionTimeout: 10000,
    navigationTimeout: 30000,

    // Use 'domcontentloaded' instead of 'load' for dev mode (HMR blocks load event)
    launchOptions: {
      // slowMo: 50, // Uncomment to debug
    },
  },

  // Global timeout
  timeout: 60000,

  // Expect timeout
  expect: {
    timeout: 10000,
  },

  // Configure projects based on test mode
  projects: getProjects(),

  // Run servers before starting tests
  // Note: Backend (api-gateway, user-service) must be running separately for critical tests
  //
  // LOCAL DEV: Set SKIP_SERVER=1 to skip webServer startup (when servers already running)
  //   SKIP_SERVER=1 npm run test:e2e:payment
  //
  // CI: webServer starts automatically
  webServer: getWebServers(),

  // Output folder for test results
  outputDir: 'test-results',
});

/**
 * Get projects based on TEST_MODE
 */
function getProjects() {
  const criticalProjects = [
    // Critical tests run on Chromium only (for Firebase Auth Emulator compatibility)
    {
      name: 'critical-chromium',
      testMatch: /critical\/.*\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'] },
    },
  ];

  const mockedProjects = [
    // Mocked tests can run on multiple browsers
    {
      name: 'mocked-chromium',
      testMatch: /mocked\/.*\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mocked-firefox',
      testMatch: /mocked\/.*\.spec\.ts$/,
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'mocked-webkit',
      testMatch: /mocked\/.*\.spec\.ts$/,
      use: { ...devices['Desktop Safari'] },
    },
  ];

  const legacyProjects = [
    // Legacy tests (not in critical/ or mocked/) - Desktop browsers
    {
      name: 'chromium',
      testIgnore: [/critical\/.*\.spec\.ts$/, /mocked\/.*\.spec\.ts$/],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      testIgnore: [/critical\/.*\.spec\.ts$/, /mocked\/.*\.spec\.ts$/],
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testIgnore: [/critical\/.*\.spec\.ts$/, /mocked\/.*\.spec\.ts$/],
      use: { ...devices['Desktop Safari'] },
    },
    // Mobile viewports
    {
      name: 'mobile-chrome',
      testIgnore: [/critical\/.*\.spec\.ts$/, /mocked\/.*\.spec\.ts$/],
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'mobile-safari',
      testIgnore: [/critical\/.*\.spec\.ts$/, /mocked\/.*\.spec\.ts$/],
      use: { ...devices['iPhone 12'] },
    },
    // Tablet viewport
    {
      name: 'tablet',
      testIgnore: [/critical\/.*\.spec\.ts$/, /mocked\/.*\.spec\.ts$/],
      use: { ...devices['iPad Pro 11'] },
    },
  ];

  switch (TEST_MODE) {
    case 'critical':
      return criticalProjects;
    case 'mocked':
      return mockedProjects;
    case 'all':
    default:
      return [...criticalProjects, ...mockedProjects, ...legacyProjects];
  }
}

/**
 * Get web servers based on TEST_MODE
 */
function getWebServers() {
  if (process.env.SKIP_SERVER) {
    return undefined;
  }

  const nextJsServer = {
    command: 'npm run dev:test',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120000,
  };

  const firebaseEmulator = {
    command: 'firebase emulators:start --only auth --project demo-ecommerce',
    url: 'http://127.0.0.1:9099',
    reuseExistingServer: true,
    timeout: 60000,
  };

  // Mocked tests don't need Firebase Emulator
  if (TEST_MODE === 'mocked') {
    return [nextJsServer];
  }

  // Critical and all tests need both servers
  return [firebaseEmulator, nextJsServer];
}
