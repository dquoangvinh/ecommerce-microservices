'use client';

/**
 * Checkout Error Boundary
 *
 * Handles errors during the checkout process.
 * Extra care is taken to preserve cart state and provide clear recovery options.
 */

import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

export default function CheckoutError({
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
      title="Lỗi thanh toán"
      description="Đã xảy ra lỗi trong quá trình thanh toán. Giỏ hàng của bạn vẫn được lưu. Vui lòng thử lại."
      showHomeButton
      showBackButton
      backUrl="/cart"
      backLabel="Quay lại giỏ hàng"
    />
  );
}
