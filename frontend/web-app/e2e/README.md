# E2E Testing Guide

> **Stack:** Playwright 1.58.1 + Next.js 16.1.6 + MSW (Mock Service Worker)
> **Last Updated:** 2026-02-03

## Quick Start

```bash
# Run all E2E tests
npm run test:e2e

# Run MSW-mocked tests only (fast, no backend required)
npm run test:e2e:mocked

# Run critical E2E tests only (requires backend + Firebase Emulator)
npm run test:e2e:critical

# Open Playwright UI for debugging
npm run test:e2e:ui
```

## Test Categories

### 1. MSW-Mocked Tests (`e2e/mocked/`)

Tests that use Mock Service Worker to intercept API calls. **No backend required.**

| File | Description | Tests |
|------|-------------|-------|
| `products-mocked.spec.ts` | Product listing, search, filter | 15 |
| `checkout-mocked.spec.ts` | Checkout flow, payment methods | 20 |
| `orders-mocked.spec.ts` | Order history, detail, status | 18 |

**When to use:** UI behavior, user flows, component interactions.

### 2. Critical E2E Tests (`e2e/critical/`)

Tests that require real backend services. **Backend + Firebase Emulator required.**

| File | Description | Tests |
|------|-------------|-------|
| `auth-flow.spec.ts` | Phone + OTP authentication flow | 3 |
| `checkout-flow.spec.ts` | Full cart → order flow | 5 |

**When to use:** Full integration verification, payment processing, authentication.

### 3. Legacy Tests (`e2e/*.spec.ts`)

Original tests that run with real backend. Being gradually migrated to mocked/critical categories.

## Directory Structure

```
e2e/
├── critical/               # Real E2E tests (requires backend)
│   ├── auth-flow.spec.ts
│   └── checkout-flow.spec.ts
├── mocked/                 # MSW-mocked tests (no backend)
│   ├── products-mocked.spec.ts
│   ├── checkout-mocked.spec.ts
│   └── orders-mocked.spec.ts
├── fixtures/               # Test utilities
│   ├── auth.ts             # Authentication helpers
│   ├── base.ts             # Base test configuration
│   ├── helpers.ts          # Common test helpers
│   └── test-data.ts        # Test data fixtures
├── handlers/               # MSW request handlers
│   ├── products.ts
│   ├── cart.ts
│   ├── payment.ts
│   ├── orders.ts
│   └── index.ts
└── README.md
```

## Prerequisites

### For MSW-Mocked Tests
- Next.js dev server: `npm run dev:test`
- No additional services required

### For Critical E2E Tests
- Firebase Auth Emulator: `npm run firebase:emulator`
- Backend services: api-gateway, user-service, product-service, cart-service, order-service, payment-service
- Next.js dev server: `npm run dev:test`

## NPM Scripts

| Script | Description |
|--------|-------------|
| `test:e2e` | Run all E2E tests |
| `test:e2e:all` | Alias for test:e2e |
| `test:e2e:mocked` | MSW-mocked tests (parallel, fast) |
| `test:e2e:mocked:chromium` | MSW-mocked tests on Chromium only |
| `test:e2e:critical` | Critical tests (serial, backend required) |
| `test:e2e:ui` | Open Playwright Test UI |
| `test:e2e:headed` | Run tests in headed mode |
| `test:e2e:report` | Show last test report |

## Writing Tests

### Using Test Helpers

```typescript
import { test, expect } from '../fixtures/auth';
import {
  addProductToCart,
  goToCheckout,
  selectPaymentMethod
} from '../fixtures/helpers';

test('checkout with COD', async ({ page }) => {
  await addProductToCart(page);
  await goToCheckout(page, false); // false = don't add product again
  await selectPaymentMethod(page, 'cod');
  // ... assertions
});
```

### Using MSW Handlers

```typescript
import { test, expect, http, HttpResponse, passthrough } from 'next/experimental/testmode/playwright/msw';
import { productHandlers, mockProducts } from '../handlers';

const passthroughHandler = http.all('*', () => passthrough());

test.use({
  mswHandlers: [[...productHandlers, passthroughHandler], { scope: 'test' }],
});

test('displays products', async ({ page }) => {
  await page.goto('/products');
  await expect(page.getByText(mockProducts[0].name)).toBeVisible();
});
```

### Using Test Data

```typescript
import { testUser, testPayment, mockOrderData } from '../fixtures/test-data';

test('displays user phone', async ({ page }) => {
  // testUser.phone = '+84815156046'
  await page.fill('[data-testid="phone-input"]', testUser.phone);
});
```

## Test Data

### Test User
- Phone: `+84815156046`
- OTP (Firebase Emulator): `123456`

### Payment Methods
- **VNPAY**: Online payment gateway
- **BANK_TRANSFER**: Direct bank transfer with VietQR
- **COD**: Cash on delivery

### VNPay Response Codes
| Code | Meaning |
|------|---------|
| `00` | Success |
| `24` | Cancelled by user |
| `51` | Insufficient funds |
| `65` | Daily limit exceeded |
| `07` | Invalid card |

## Debugging

### View Test Report
```bash
npm run test:e2e:report
```

### Run Single Test
```bash
npx playwright test e2e/mocked/checkout-mocked.spec.ts --project=mocked-chromium
```

### Debug Mode
```bash
npx playwright test --debug
```

### Trace Viewer
```bash
npx playwright show-trace trace.zip
```

## CI/CD Integration

### GitHub Actions Example
```yaml
- name: Run E2E Tests (Mocked)
  run: npm run test:e2e:mocked

- name: Run Critical E2E Tests
  run: |
    npm run firebase:emulator &
    npm run test:e2e:critical
```

## Best Practices

1. **Test at the lowest level possible** - Use unit tests for component logic, MSW-mocked for UI flows, critical E2E only for full integration.

2. **Keep critical tests minimal** - Only test flows that cannot be mocked (authentication, payment processing).

3. **Use data-testid attributes** - Prefer `[data-testid="..."]` selectors over text or CSS selectors.

4. **Handle flaky tests** - Use `test.describe.configure({ mode: 'serial' })` for tests that share state.

5. **Clean up state** - Clear Firebase Emulator accounts before each auth test.

## Troubleshooting

### Firebase Emulator Connection Issues
```bash
# Check if emulator is running
curl http://127.0.0.1:9099/emulator/v1/projects/demo-ecommerce/verificationCodes
```

### MSW Not Intercepting Requests
- Ensure `testProxy: true` is set in `next.config.ts`
- MSW only intercepts external fetch requests, not relative URLs (`/api/...`)

### Tests Timing Out
- Increase timeout in test: `test.setTimeout(60000)`
- Use `waitForLoadState('networkidle')` instead of fixed timeouts

## References

- [Playwright Docs](https://playwright.dev/docs/intro)
- [MSW Docs](https://mswjs.io/docs)
- [Next.js Test Mode](https://github.com/vercel/next.js/tree/canary/packages/next/src/experimental/testmode)
- [Testing Pyramid](https://martinfowler.com/bliki/TestPyramid.html)
- [E2E Testing Roadmap](../../../docs/E2E_TESTING_ROADMAP.md)
