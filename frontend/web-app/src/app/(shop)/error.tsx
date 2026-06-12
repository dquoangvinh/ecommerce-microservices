'use client';

/**
 * Shop Routes Error Boundary
 *
 * Handles errors in shopping-related pages:
 * - Products
 * - Cart
 * - Checkout
 * - Orders
 * - Profile
 */

import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

export default function ShopError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const errorType = detectErrorType(error as Error & { status?: number });

  return (
    <ErrorBoundaryUI
      error={error}
      retry={unstable_retry}
      errorType={errorType}
      showHomeButton
      showBackButton
      backUrl="/products"
      backLabel="Xem sản phẩm"
    />
  );
}
