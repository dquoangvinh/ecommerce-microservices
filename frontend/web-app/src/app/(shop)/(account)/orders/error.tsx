'use client';

/**
 * Orders Routes Error Boundary
 *
 * Handles errors in order listing and detail pages.
 */

import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

export default function OrdersError({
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
      title="Lỗi tải đơn hàng"
      description="Không thể tải thông tin đơn hàng. Vui lòng thử lại."
      showHomeButton
      showBackButton
      backUrl="/orders"
      backLabel="Danh sách đơn hàng"
    />
  );
}
