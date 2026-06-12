'use client';

/**
 * Admin Routes Error Boundary
 *
 * Handles errors in admin dashboard pages.
 */

import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

export default function AdminError({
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
      title="Lỗi quản trị"
      description="Đã xảy ra lỗi trong trang quản trị. Vui lòng thử lại."
      showHomeButton
      showBackButton
      backUrl="/admin/dashboard"
      backLabel="Dashboard"
    />
  );
}
