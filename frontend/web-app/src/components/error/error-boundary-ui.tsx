'use client';

/**
 * Reusable Error Boundary UI Component
 *
 * Provides consistent error UI across all route error boundaries.
 * Supports different error types and customizable actions.
 */

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home, ArrowLeft, Bug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ErrorType = 'generic' | 'network' | 'notFound' | 'unauthorized' | 'forbidden' | 'server' | 'chunkLoad';

interface ErrorBoundaryUIProps {
  /** The error object */
  error: Error & { digest?: string };
  /** Function to retry the failed operation (re-fetches RSC data + re-renders) */
  retry: () => void;
  /** Type of error for customized messaging */
  errorType?: ErrorType;
  /** Custom title override */
  title?: string;
  /** Custom description override */
  description?: string;
  /** Show back to home button */
  showHomeButton?: boolean;
  /** Show back button */
  showBackButton?: boolean;
  /** Custom back URL */
  backUrl?: string;
  /** Custom back label */
  backLabel?: string;
  /** Additional CSS classes */
  className?: string;
}

const errorConfig: Record<ErrorType, { title: string; description: string; icon: typeof AlertTriangle }> = {
  generic: {
    title: 'Đã xảy ra lỗi',
    description: 'Chúng tôi gặp sự cố khi xử lý yêu cầu của bạn. Vui lòng thử lại.',
    icon: AlertTriangle,
  },
  network: {
    title: 'Lỗi kết nối',
    description: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.',
    icon: AlertTriangle,
  },
  notFound: {
    title: 'Không tìm thấy',
    description: 'Nội dung bạn đang tìm kiếm không tồn tại hoặc đã bị xóa.',
    icon: AlertTriangle,
  },
  unauthorized: {
    title: 'Chưa đăng nhập',
    description: 'Bạn cần đăng nhập để truy cập nội dung này.',
    icon: AlertTriangle,
  },
  forbidden: {
    title: 'Không có quyền truy cập',
    description: 'Bạn không có quyền truy cập nội dung này.',
    icon: AlertTriangle,
  },
  server: {
    title: 'Lỗi máy chủ',
    description: 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.',
    icon: Bug,
  },
  chunkLoad: {
    title: 'Phiên bản mới',
    description: 'Ứng dụng đã được cập nhật. Trang sẽ tự động tải lại.',
    icon: RefreshCw,
  },
};

export function ErrorBoundaryUI({
  error,
  retry,
  errorType = 'generic',
  title,
  description,
  showHomeButton = true,
  showBackButton = false,
  backUrl,
  backLabel = 'Quay lại',
  className,
}: ErrorBoundaryUIProps) {
  const config = errorConfig[errorType];
  const Icon = config.icon;
  const displayTitle = title || config.title;
  const displayDescription = description || config.description;

  useEffect(() => {
    // Log error for debugging
    console.error('Error boundary caught:', error);

    // ChunkLoadError auto-recovery: reload page once to fetch new chunks
    if (errorType === 'chunkLoad') {
      const key = 'chunk-reload-attempted';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        return;
      }
      // Clear flag so next navigation can retry again
      sessionStorage.removeItem(key);
    }

    // In production, send to error tracking service
    if (process.env.NODE_ENV === 'production' && error.digest) {
      // Example: Sentry.captureException(error);
      console.error('Error digest:', error.digest);
    }
  }, [error, errorType]);

  return (
    <div
      className={cn(
        'flex min-h-[400px] items-center justify-center px-4 py-16',
        className
      )}
      role="alert"
      aria-live="assertive"
    >
      <div className="max-w-md text-center">
        {/* Error Icon */}
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <Icon
            className="h-8 w-8 text-destructive"
            aria-hidden="true"
          />
        </div>

        {/* Error Message */}
        <h1 className="mb-2 text-2xl font-bold">{displayTitle}</h1>
        <p className="mb-6 text-muted-foreground">{displayDescription}</p>

        {/* Error Details (Development Only) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mb-6 rounded-lg bg-muted p-4 text-left">
            <p className="break-all font-mono text-sm text-destructive">
              {error.message}
            </p>
            {error.digest && (
              <p className="mt-2 text-xs text-muted-foreground">
                Digest: {error.digest}
              </p>
            )}
            {error.stack && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                  Stack trace
                </summary>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-xs">
                  {error.stack}
                </pre>
              </details>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button onClick={retry} className="w-full sm:w-auto">
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Thử lại
          </Button>

          {showBackButton && backUrl && (
            <Link href={backUrl}>
              <Button variant="outline" className="w-full sm:w-auto">
                <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                {backLabel}
              </Button>
            </Link>
          )}

          {showHomeButton && (
            <Link href="/">
              <Button variant="outline" className="w-full sm:w-auto">
                <Home className="mr-2 h-4 w-4" aria-hidden="true" />
                Về trang chủ
              </Button>
            </Link>
          )}
        </div>

        {/* Support Info */}
        <p className="mt-6 text-sm text-muted-foreground">
          Nếu sự cố vẫn tiếp diễn, vui lòng{' '}
          <Link href="/contact" className="text-primary hover:underline">
            liên hệ hỗ trợ
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * Utility to detect error type from error object or status code
 */
export function detectErrorType(error: Error & { status?: number; code?: string }): ErrorType {
  // Check for chunk load errors (stale deployment chunks)
  if (
    error.name === 'ChunkLoadError' ||
    error.message.includes('Loading chunk') ||
    error.message.includes('Failed to load chunk')
  ) {
    return 'chunkLoad';
  }

  // Check for network errors
  if (
    error.message.includes('fetch') ||
    error.message.includes('network') ||
    error.message.includes('ECONNREFUSED') ||
    error.code === 'ECONNREFUSED'
  ) {
    return 'network';
  }

  // Check for HTTP status codes
  if (error.status) {
    if (error.status === 401) return 'unauthorized';
    if (error.status === 403) return 'forbidden';
    if (error.status === 404) return 'notFound';
    if (error.status >= 500) return 'server';
  }

  return 'generic';
}
