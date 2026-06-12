'use client';

/**
 * Auth Routes Error Boundary
 *
 * Handles errors in authentication pages:
 * - Login
 * - Register
 * - Forgot Password
 * - Reset Password
 */

import { ErrorBoundaryUI, detectErrorType } from '@/components/error';

export default function AuthError({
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
      title="Lỗi xác thực"
      description="Đã xảy ra lỗi trong quá trình xác thực. Vui lòng thử lại."
      showHomeButton
      showBackButton
      backUrl="/api/signin"
      backLabel="Về đăng nhập"
    />
  );
}
