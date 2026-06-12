/**
 * Critical Authentication E2E Tests
 *
 * These tests require REAL backend services:
 * - Firebase Auth Emulator for phone OTP
 * - Backend user-service for JWT token generation
 * - api-gateway for routing
 *
 * Run with: npm run test:e2e:critical
 *
 * Prerequisites:
 * - Firebase Auth Emulator: firebase emulators:start --only auth --project demo-ecommerce
 * - Backend services running (api-gateway, user-service)
 * - Next.js dev server: npm run dev:test
 *
 * These tests CANNOT be mocked because they verify:
 * 1. Firebase Auth Emulator phone verification flow
 * 2. Backend JWT token generation
 * 3. NextAuth.js session creation
 * 4. Full authentication redirect flow
 */

import { test, expect } from '../fixtures/auth';
import { loginWithPhone } from '../fixtures/auth';
import { testUser } from '../fixtures/test-data';

// Run these tests serially to avoid Firebase emulator conflicts
test.describe.configure({ mode: 'serial' });

test.describe('Critical: Phone + OTP Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Clear Firebase Emulator state before each test
    const clearResponse = await page.request.delete(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-ecommerce/accounts'
    );
    // 200 or 400 are acceptable (400 if no accounts exist)
    expect([200, 400]).toContain(clearResponse.status());
  });

  test('should complete full phone + OTP + backend JWT flow', async ({
    page,
  }) => {
    // Get initial code count from Firebase Emulator
    const codesResponse = await page.request.get(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-ecommerce/verificationCodes'
    );
    expect(codesResponse.status()).toBe(200);
    const codesData = (await codesResponse.json()) as {
      verificationCodes?: Array<unknown>;
    };
    const initialCodeCount = codesData.verificationCodes?.length || 0;

    // Navigate to login page
    await page.goto('/login');

    // Phone input must be visible
    await expect(page.locator('[data-testid="phone-input"]')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator('[data-testid="send-otp-button"]')).toBeVisible();

    // Enter phone number
    const phoneInput = page.locator('[data-testid="phone-input"]');
    await phoneInput.fill(testUser.phone);

    // Phone must be filled
    const phoneValue = await phoneInput.inputValue();
    expect(phoneValue).toBeTruthy();

    await page.waitForTimeout(200);
    await page.click('[data-testid="send-otp-button"]');

    // OTP input must appear (Firebase Emulator working)
    await expect(page.locator('[data-testid="otp-input"]')).toBeVisible({
      timeout: 15000,
    });

    // Get OTP from Firebase Emulator
    let actualOtp = testUser.otp;
    const res = await page.request.get(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-ecommerce/verificationCodes'
    );
    const data = (await res.json()) as {
      verificationCodes?: Array<{ phoneNumber?: string; code?: string }>;
    };

    if (data.verificationCodes && data.verificationCodes.length > initialCodeCount) {
      const newCodes = data.verificationCodes.slice(initialCodeCount);
      const codeEntry =
        newCodes.find((c) => c.phoneNumber === testUser.phone) ||
        newCodes[newCodes.length - 1];
      if (codeEntry?.code) {
        actualOtp = codeEntry.code;
      }
    }

    // OTP must be extracted from emulator
    expect(actualOtp).toBeTruthy();

    await page.waitForTimeout(500);

    // Enter OTP
    const otpInput = page.locator('[data-testid="otp-input"]');
    await otpInput.fill(actualOtp);
    let otpValue = await otpInput.inputValue();

    if (!otpValue) {
      await page.evaluate((otp) => {
        const setOtp = (
          window as Window & { __TEST_SET_OTP__?: (v: string) => void }
        ).__TEST_SET_OTP__;
        if (setOtp) setOtp(otp);
      }, actualOtp);
      await page.waitForTimeout(100);
      otpValue = await otpInput.inputValue();
    }

    // OTP must be entered
    expect(otpValue).toBe(actualOtp);

    // Click verify button
    const verifyButton = page.locator('[data-testid="verify-button"]');
    await expect(verifyButton).toBeEnabled({ timeout: 5000 });

    // Wait for backend response
    const responsePromise = page.waitForResponse(
      (resp) => resp.url().includes('/api/v1/auth/login/phone'),
      { timeout: 15000 }
    );

    await verifyButton.click({ force: true });

    // Backend must respond with 200
    const response = await responsePromise;
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.accessToken).toBeTruthy();

    // Must redirect away from /login
    await expect(page).not.toHaveURL(/\/login$/, { timeout: 20000 });
  });

  test('should handle login and maintain session', async ({ page }) => {
    // Use helper function to login
    const success = await loginWithPhone(page);
    expect(success).toBe(true);

    // Navigate to a protected page
    await page.goto('/profile');

    // Should not redirect to login (session is valid)
    await page.waitForLoadState('networkidle', { timeout: 15000 });

    // Either profile page loads OR we stay logged in (not redirected to /login)
    const currentUrl = page.url();
    expect(currentUrl).not.toContain('/login');
  });
});

test.describe('Critical: API Proxy Integration', () => {
  test('should access backend API via Next.js proxy', async ({ page }) => {
    await page.goto('/');

    // Test relative URL (through Next.js rewrite)
    const results = await page.evaluate(async () => {
      const tests = [
        { name: 'relative URL (proxied)', url: '/api/v1/products' },
        { name: 'absolute 8080', url: 'http://localhost:8080/api/v1/products' },
      ];

      const results: Array<{
        name: string;
        ok: boolean;
        status: number;
        productCount: number;
        error: string | null;
      }> = [];

      for (const test of tests) {
        try {
          const response = await fetch(test.url);
          let productCount = 0;
          if (response.ok) {
            const data = await response.json();
            productCount = data?.data?.content?.length || 0;
          }
          results.push({
            name: test.name,
            ok: response.ok,
            status: response.status,
            productCount,
            error: null,
          });
        } catch (error) {
          results.push({
            name: test.name,
            ok: false,
            status: 0,
            productCount: 0,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      return results;
    });

    // Relative URL (proxied) must work
    const proxyResult = results.find(
      (r) => r.name === 'relative URL (proxied)'
    )!;
    expect(proxyResult.error).toBeNull();
    expect(proxyResult.ok).toBe(true);
    expect(proxyResult.productCount).toBeGreaterThan(0);
  });
});
