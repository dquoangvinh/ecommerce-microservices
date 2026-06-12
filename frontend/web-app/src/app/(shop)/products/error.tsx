'use client';

/**
 * Products Routes Error Boundary
 *
 * Handles errors in product listing and detail pages.
 */

import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

export default function ProductsError({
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
      title="Lỗi tải sản phẩm"
      description="Không thể tải thông tin sản phẩm. Vui lòng thử lại."
      showHomeButton
      showBackButton
      backUrl="/products"
      backLabel="Danh sách sản phẩm"
    />
  );
}
