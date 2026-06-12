import * as React from 'react';

/**
 * Visually Hidden Component
 *
 * Hides content visually while keeping it accessible to screen readers.
 * Use this for providing additional context that sighted users don't need.
 *
 * Common use cases:
 * - Icon-only buttons: Add descriptive text
 * - Form labels that are visually represented by other elements
 * - Providing context for links ("Read more" → "Read more about Product X")
 * - Status messages and live region content
 *
 * WCAG 1.3.1: Info and Relationships (Level A)
 * @see https://www.w3.org/WAI/WCAG21/Understanding/info-and-relationships.html
 */

interface VisuallyHiddenProps {
  /** Content to hide visually but keep accessible */
  children: React.ReactNode;
  /** HTML element to render */
  as?: React.ElementType;
  /** Whether the element should be focusable (useful for skip links) */
  focusable?: boolean;
}

export function VisuallyHidden({
  children,
  as: Component = 'span',
  focusable = false,
}: VisuallyHiddenProps) {
  return (
    <Component
      className={focusable ? 'sr-only-focusable' : 'sr-only'}
      tabIndex={focusable ? 0 : undefined}
    >
      {children}
    </Component>
  );
}

/**
 * Screen Reader Only Text
 *
 * A simpler alias for VisuallyHidden.
 */
export function SrOnly({ children }: { children: React.ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

/**
 * External Link Indicator
 *
 * Provides screen reader announcement for links that open in new tabs.
 */
export function ExternalLinkIndicator() {
  return (
    <span className="sr-only">
      (mở trong tab mới)
    </span>
  );
}

/**
 * Required Field Indicator
 *
 * Provides accessible indicator for required form fields.
 */
interface RequiredIndicatorProps {
  /** Visual indicator (default: *) */
  visual?: React.ReactNode;
}

export function RequiredIndicator({ visual = '*' }: RequiredIndicatorProps) {
  return (
    <span className="text-destructive ml-1" aria-hidden="true">
      {visual}
      <span className="sr-only">(bắt buộc)</span>
    </span>
  );
}

/**
 * Loading Announcement
 *
 * Announces loading states to screen readers.
 */
interface LoadingAnnouncementProps {
  /** Whether loading is in progress */
  isLoading: boolean;
  /** Custom loading message */
  loadingMessage?: string;
  /** Custom loaded message */
  loadedMessage?: string;
}

export function LoadingAnnouncement({
  isLoading,
  loadingMessage = 'Đang tải...',
  loadedMessage = 'Đã tải xong',
}: LoadingAnnouncementProps) {
  const [announced, setAnnounced] = React.useState(false);

  React.useEffect(() => {
    if (!isLoading && announced) {
      // Announce completion when loading finishes
      const timeoutId = setTimeout(() => setAnnounced(false), 1000);
      return () => clearTimeout(timeoutId);
    }
    if (isLoading) {
      setAnnounced(true);
    }
  }, [isLoading, announced]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {isLoading ? loadingMessage : announced ? loadedMessage : ''}
    </div>
  );
}

/**
 * Accessible Icon Component
 *
 * Wraps icons with proper accessibility attributes.
 */
interface AccessibleIconProps {
  /** The icon element */
  children: React.ReactNode;
  /** Accessible label for the icon */
  label: string;
  /** Whether the icon is purely decorative */
  decorative?: boolean;
}

export function AccessibleIcon({
  children,
  label,
  decorative = false,
}: AccessibleIconProps) {
  if (decorative) {
    return (
      <span aria-hidden="true">
        {children}
      </span>
    );
  }

  return (
    <span role="img" aria-label={label}>
      {children}
    </span>
  );
}

/**
 * Current Page Indicator
 *
 * Announces the current page to screen readers in navigation.
 */
interface CurrentPageIndicatorProps {
  /** Whether this is the current page */
  isCurrent: boolean;
}

export function CurrentPageIndicator({ isCurrent }: CurrentPageIndicatorProps) {
  if (!isCurrent) return null;

  return <span className="sr-only">(trang hiện tại)</span>;
}
