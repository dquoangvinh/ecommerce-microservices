'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Route Announcer Component
 *
 * Announces page navigation changes to screen readers.
 * This is essential for SPAs where traditional page loads don't occur.
 *
 * WCAG 4.1.3: Status Messages (Level AA)
 * @see https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html
 */

interface RouteAnnouncerProps {
  /** Custom message format. Use {title} as placeholder for page title */
  messageFormat?: string;
}

// Map of paths to Vietnamese page names
const PAGE_TITLES: Record<string, string> = {
  '/': 'Trang chủ',
  '/products': 'Sản phẩm',
  '/cart': 'Giỏ hàng',
  '/checkout': 'Thanh toán',
  '/orders': 'Đơn hàng',
  '/profile': 'Tài khoản',
  '/login': 'Đăng nhập',
  '/register': 'Đăng ký',
  '/forgot-password': 'Quên mật khẩu',
  '/reset-password': 'Đặt lại mật khẩu',
  '/admin/dashboard': 'Quản trị viên',
};

function getPageTitle(pathname: string): string {
  // Check exact match first
  if (PAGE_TITLES[pathname]) {
    return PAGE_TITLES[pathname];
  }

  // Check pattern matches
  if (pathname.startsWith('/products/')) {
    return 'Chi tiết sản phẩm';
  }
  if (pathname.startsWith('/orders/')) {
    return 'Chi tiết đơn hàng';
  }
  if (pathname.startsWith('/admin/')) {
    return 'Quản trị viên';
  }
  if (pathname.startsWith('/profile/')) {
    return 'Cài đặt tài khoản';
  }

  // Fallback to document title or generic message
  if (typeof document !== 'undefined' && document.title) {
    // Extract title before the site name separator
    const title = document.title.split('|')[0].trim();
    return title || 'Trang mới';
  }

  return 'Trang mới';
}

export function RouteAnnouncer({
  messageFormat = 'Đã chuyển đến trang {title}',
}: RouteAnnouncerProps) {
  const pathname = usePathname();
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    // Small delay to ensure page title is updated
    const timeoutId = setTimeout(() => {
      const pageTitle = getPageTitle(pathname);
      const message = messageFormat.replace('{title}', pageTitle);
      setAnnouncement(message);

      // Clear announcement after screen reader has time to read it
      setTimeout(() => setAnnouncement(''), 1000);
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [pathname, messageFormat]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {announcement}
    </div>
  );
}

/**
 * Focus Manager Hook
 *
 * Manages focus after route changes to ensure keyboard users
 * are positioned at the start of new content.
 */
export function useFocusOnRouteChange(
  ref: React.RefObject<HTMLElement>,
  options?: {
    /** Whether to scroll to the element */
    scroll?: boolean;
    /** Delay before focusing (ms) */
    delay?: number;
  }
) {
  const pathname = usePathname();
  const { scroll = false, delay = 100 } = options || {};

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (ref.current) {
        ref.current.focus({ preventScroll: !scroll });
      }
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [pathname, ref, scroll, delay]);
}
