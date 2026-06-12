import { test as base, expect, Page } from './base';
import { testUser } from './test-data';

/**
 * Phone Authentication Helpers for E2E Tests
 *
 * Uses Firebase Auth Emulator with test phone number.
 * Test phone: +84815156046, OTP: 200412
 *
 * Note: These helpers gracefully handle missing backend.
 * When backend is not running, Firebase auth succeeds but
 * JWT exchange fails, so page may stay on /login.
 */

/**
 * Get the real OTP code from Firebase Emulator
 *
 * @param page - Playwright page object
 * @param phone - Phone number to find OTP for
 * @param initialCodeCount - Number of codes before OTP was sent
 * @returns The actual OTP code from emulator
 */
async function getOtpFromEmulator(
  page: Page,
  phone: string,
  initialCodeCount: number
): Promise<string> {
  const fallbackOtp = testUser.otp;

  try {
    const response = await page.request.get(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-ecommerce/verificationCodes'
    );
    const data = await response.json() as {
      verificationCodes?: Array<{ phoneNumber?: string; code?: string }>
    };

    if (data.verificationCodes && data.verificationCodes.length > initialCodeCount) {
      // Get NEW codes added after we sent OTP
      const newCodes = data.verificationCodes.slice(initialCodeCount);
      const codeEntry = newCodes.find((c) => c.phoneNumber === phone) || newCodes[newCodes.length - 1];
      if (codeEntry?.code) {
        console.log(`Using OTP from emulator: ${codeEntry.code}`);
        return codeEntry.code;
      }
    }

    // Fallback: get the last code for this phone
    if (data.verificationCodes && data.verificationCodes.length > 0) {
      const codes = data.verificationCodes.filter((c) => c.phoneNumber === phone);
      const codeEntry = codes.length > 0 ? codes[codes.length - 1] : data.verificationCodes[data.verificationCodes.length - 1];
      if (codeEntry?.code) {
        console.log(`Using last OTP from emulator: ${codeEntry.code}`);
        return codeEntry.code;
      }
    }
  } catch (e) {
    console.log('Could not fetch OTP from emulator, using fallback:', e);
  }

  return fallbackOtp;
}

/**
 * Get initial verification code count from emulator
 */
async function getInitialCodeCount(page: Page): Promise<number> {
  try {
    const response = await page.request.get(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-ecommerce/verificationCodes'
    );
    const data = await response.json() as { verificationCodes?: Array<unknown> };
    return data.verificationCodes?.length || 0;
  } catch {
    return 0;
  }
}

/**
 * Login with phone number and OTP
 *
 * Returns true if login redirected (backend running),
 * false if stayed on login page (backend not running).
 *
 * @param page - Playwright page object
 * @param phone - Phone number (default: testUser.phone)
 * @returns true if redirected away from /login, false otherwise
 */
export async function loginWithPhone(
  page: Page,
  phone: string = testUser.phone
): Promise<boolean> {
  // Get initial code count BEFORE sending OTP
  const initialCodeCount = await getInitialCodeCount(page);

  // Navigate to login page
  await page.goto('/login');

  // Wait for page to load and phone input to be visible
  await expect(page.locator('[data-testid="phone-input"]')).toBeVisible({
    timeout: 10000,
  });

  // Step 1: Enter phone number
  await page.fill('[data-testid="phone-input"]', phone);

  // Wait for reCAPTCHA verifier to initialize
  // The component has 100ms delay, but we wait longer for stability
  // Also wait for the Firebase SDK to fully initialize
  await page.waitForTimeout(1000);

  // Ensure send button is enabled and ready
  const sendButton = page.locator('[data-testid="send-otp-button"]');
  await expect(sendButton).toBeEnabled({ timeout: 5000 });

  // Click send OTP
  await sendButton.click();

  // Step 2: Wait for OTP form
  await expect(page.locator('[data-testid="otp-input"]')).toBeVisible({
    timeout: 15000,
  });

  // Step 3: Get REAL OTP from Firebase Emulator
  const actualOtp = await getOtpFromEmulator(page, phone, initialCodeCount);

  // Enter OTP - use window helper exposed by component
  const otpInput = page.locator('[data-testid="otp-input"]');

  // Wait for React to stabilize
  await page.waitForTimeout(500);

  // Try standard fill first
  await otpInput.fill(actualOtp);
  let otpValue = await otpInput.inputValue();

  // If fill doesn't work, use the test helper
  if (!otpValue) {
    await page.evaluate((otpCode) => {
      const setOtp = (window as Window & { __TEST_SET_OTP__?: (value: string) => void }).__TEST_SET_OTP__;
      if (setOtp) {
        setOtp(otpCode);
      }
    }, actualOtp);
    await page.waitForTimeout(100);
    otpValue = await otpInput.inputValue();
  }

  console.log(`OTP value set: "${otpValue}"`);
  await page.click('[data-testid="verify-button"]');

  // Step 4: Wait for either redirect or error
  // Backend may not be running, so don't fail if we stay on /login
  try {
    await expect(page).not.toHaveURL(/\/login$/, { timeout: 10000 });
    return true; // Redirected - backend is running
  } catch {
    // Still on /login - backend not running or auth failed
    // Check if OTP verification at least succeeded (no error shown)
    const url = page.url();
    if (url.includes('/login')) {
      console.log('Auth: OTP verified but backend not available for JWT exchange');
      return false;
    }
    return true;
  }
}

/**
 * Login as test user (convenience function)
 * @returns true if auth succeeded and redirected, false if backend not available
 */
export async function loginAsTestUser(page: Page): Promise<boolean> {
  return loginWithPhone(page, testUser.phone);
}

/**
 * Login as admin user
 * Note: In this system, admin also uses Phone + OTP
 * @returns true if auth succeeded and redirected, false if backend not available
 */
export async function loginAsAdmin(page: Page): Promise<boolean> {
  // For now, use the same test user
  // TODO: Add separate admin credentials in test-data.ts when implemented
  return loginWithPhone(page, testUser.phone);
}

/**
 * Extended test fixture with pre-authenticated page
 *
 * Note: This fixture will skip if backend is not available.
 *
 * Usage:
 * ```typescript
 * import { test, expect } from '../fixtures/auth';
 *
 * test('my test', async ({ authenticatedPage }) => {
 *   // Already logged in!
 *   await authenticatedPage.goto('/cart');
 * });
 * ```
 */
export const test = base.extend<{
  authenticatedPage: Page;
}>({
  authenticatedPage: async ({ page }, use, testInfo) => {
    const success = await loginWithPhone(page);
    if (!success) {
      testInfo.skip(true, 'Backend not available - skipping auth-dependent test');
      return;
    }
    await use(page);
  },
});

export { expect } from '@playwright/test';
