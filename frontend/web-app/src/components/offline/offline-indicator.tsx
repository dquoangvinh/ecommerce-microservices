'use client';

/**
 * Offline Indicator Component
 *
 * Shows a banner when the user loses internet connection.
 * Automatically hides when connection is restored.
 */

import { useOnlineStatus, useNetworkStatus } from '@/lib/fetch';
import { Wifi, WifiOff, AlertTriangle, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface OfflineIndicatorProps {
  /** Position of the indicator */
  position?: 'top' | 'bottom';
  /** Allow dismissing the indicator */
  dismissible?: boolean;
  /** Show slow connection warning */
  showSlowConnection?: boolean;
  /** Custom offline message */
  offlineMessage?: string;
  /** Custom slow connection message */
  slowMessage?: string;
  /** Additional CSS classes */
  className?: string;
}

export function OfflineIndicator({
  position = 'bottom',
  dismissible = false,
  showSlowConnection = true,
  offlineMessage = 'Bạn đang offline. Một số tính năng có thể không hoạt động.',
  slowMessage = 'Kết nối mạng chậm. Tải trang có thể mất nhiều thời gian hơn.',
  className,
}: OfflineIndicatorProps) {
  const { isOnline, isSlowConnection } = useNetworkStatus();
  const [isDismissed, setIsDismissed] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  // Track if we were offline to show reconnected message
  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
      setIsDismissed(false);
    } else if (wasOffline) {
      // Show reconnected message briefly
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);

  // Don't show if dismissed or if online (and not showing reconnected message)
  if (isDismissed) return null;
  if (isOnline && !showReconnected && !(showSlowConnection && isSlowConnection)) return null;

  // Determine what to show
  let message = offlineMessage;
  let Icon = WifiOff;
  let bgColor = 'bg-destructive';
  let textColor = 'text-destructive-foreground';

  if (isOnline && showReconnected) {
    message = 'Đã kết nối lại!';
    Icon = Wifi;
    bgColor = 'bg-green-600';
    textColor = 'text-white';
  } else if (isOnline && isSlowConnection && showSlowConnection) {
    message = slowMessage;
    Icon = AlertTriangle;
    bgColor = 'bg-yellow-500';
    textColor = 'text-yellow-950';
  }

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'fixed left-0 right-0 z-50 px-4 py-2',
        position === 'top' ? 'top-0' : 'bottom-0',
        bgColor,
        textColor,
        className
      )}
    >
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span className="text-sm font-medium">{message}</span>
        </div>

        {dismissible && !showReconnected && (
          <button
            onClick={() => setIsDismissed(true)}
            className="p-1 hover:opacity-80 transition-opacity"
            aria-label="Đóng thông báo"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Compact offline indicator (just an icon)
 */
export function OfflineIndicatorCompact({ className }: { className?: string }) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-label="Không có kết nối mạng"
      className={cn(
        'flex items-center gap-1 text-destructive',
        className
      )}
    >
      <WifiOff className="h-4 w-4" />
      <span className="text-xs">Offline</span>
    </div>
  );
}

/**
 * Full-page offline screen for critical pages
 */
export function OfflineScreen({
  title = 'Không có kết nối mạng',
  description = 'Vui lòng kiểm tra kết nối internet của bạn và thử lại.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  const isOnline = useOnlineStatus();

  // Auto-retry when back online
  useEffect(() => {
    if (isOnline && onRetry) {
      onRetry();
    }
  }, [isOnline, onRetry]);

  return (
    <div className="flex min-h-[400px] items-center justify-center px-4 py-16">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <WifiOff className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        </div>

        <h1 className="mb-2 text-2xl font-bold">{title}</h1>
        <p className="mb-6 text-muted-foreground">{description}</p>

        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Thử lại
          </button>
        )}

        <p className="mt-6 text-sm text-muted-foreground">
          Trang sẽ tự động tải lại khi có kết nối.
        </p>
      </div>
    </div>
  );
}
