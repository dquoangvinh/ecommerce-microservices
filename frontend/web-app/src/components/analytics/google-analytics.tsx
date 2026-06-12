/**
 * Google Analytics 4 Component
 *
 * Integrates GA4 using @next/third-parties for optimal performance.
 * Only loads in production when GA_MEASUREMENT_ID is configured.
 *
 * Features:
 * - Automatic page view tracking (via browser history events)
 * - Custom event tracking via sendGAEvent
 * - Web Vitals integration (sends metrics to GA)
 *
 * @see https://nextjs.org/docs/app/guides/third-party-libraries#google-analytics
 */

import { GoogleAnalytics as GA } from '@next/third-parties/google';

interface GoogleAnalyticsProps {
  gaId?: string;
}

/**
 * Google Analytics component wrapper
 *
 * Only renders in production with valid GA_MEASUREMENT_ID
 */
export function GoogleAnalytics({ gaId }: GoogleAnalyticsProps) {
  const measurementId = gaId || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

  // Don't render in development or if no measurement ID
  if (process.env.NODE_ENV !== 'production' || !measurementId) {
    return null;
  }

  return <GA gaId={measurementId} />;
}

// Re-export sendGAEvent for custom event tracking
export { sendGAEvent } from '@next/third-parties/google';
