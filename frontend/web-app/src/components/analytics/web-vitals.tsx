'use client';

import { useReportWebVitals } from 'next/web-vitals';

type WebVitalsMetric = Parameters<typeof useReportWebVitals>[0] extends (
  metric: infer T
) => void
  ? T
  : never;

// Thresholds for Core Web Vitals (based on Google's guidelines)
const THRESHOLDS = {
  LCP: { good: 2500, poor: 4000 }, // ms
  FID: { good: 100, poor: 300 }, // ms
  CLS: { good: 0.1, poor: 0.25 }, // score
  INP: { good: 200, poor: 500 }, // ms
  FCP: { good: 1800, poor: 3000 }, // ms
  TTFB: { good: 800, poor: 1800 }, // ms
};

/**
 * Format metric value for display
 */
function formatMetricValue(name: string, value: number): string {
  if (name === 'CLS') {
    return value.toFixed(3);
  }
  return `${Math.round(value)}ms`;
}

/**
 * Get rating based on metric thresholds
 */
function getMetricRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  const threshold = THRESHOLDS[name as keyof typeof THRESHOLDS];
  if (!threshold) return 'good';

  if (value <= threshold.good) return 'good';
  if (value <= threshold.poor) return 'needs-improvement';
  return 'poor';
}

/**
 * Log Web Vitals to console in development
 */
function logWebVitalsToConsole(metric: WebVitalsMetric): void {
  const rating = metric.rating || getMetricRating(metric.name, metric.value);
  const formattedValue = formatMetricValue(metric.name, metric.value);

  const colors: Record<'good' | 'needs-improvement' | 'poor', string> = {
    good: 'color: #0cce6b',
    'needs-improvement': 'color: #ffa400',
    poor: 'color: #ff4e42',
  };

  const colorKey = rating as keyof typeof colors;
  console.log(
    `%c[Web Vitals] ${metric.name}: ${formattedValue} (${rating})`,
    colors[colorKey] || colors.good
  );
}

/**
 * Send Web Vitals to analytics endpoint
 * Uses sendBeacon for reliability, falls back to fetch
 */
function sendWebVitalsToAnalytics(metric: WebVitalsMetric): void {
  const analyticsEndpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;

  if (!analyticsEndpoint) {
    // In development or if no endpoint configured, just log
    if (process.env.NODE_ENV === 'development') {
      logWebVitalsToConsole(metric);
    }
    return;
  }

  const body = JSON.stringify({
    name: metric.name,
    value: metric.value,
    rating: metric.rating || getMetricRating(metric.name, metric.value),
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
    url: window.location.href,
    timestamp: Date.now(),
  });

  // Use sendBeacon if available (more reliable for page unload)
  if (typeof navigator.sendBeacon === 'function') {
    navigator.sendBeacon(analyticsEndpoint, body);
    return;
  }

  // Fallback to fetch with keepalive
  fetch(analyticsEndpoint, {
    method: 'POST',
    body,
    headers: {
      'Content-Type': 'application/json',
    },
    keepalive: true,
  }).catch((error) => {
    console.error('[Web Vitals] Failed to send analytics:', error);
  });
}

/**
 * Send to Google Analytics 4 if available
 */
function sendToGoogleAnalytics(metric: WebVitalsMetric): void {
  // Check if gtag is available
  if (typeof window === 'undefined' || !('gtag' in window)) {
    return;
  }

  const gtag = (window as Window & { gtag?: Gtag.Gtag }).gtag;
  if (!gtag) return;

  // CLS values need to be multiplied by 1000 for GA
  const value = Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value);

  gtag('event', metric.name, {
    value,
    event_label: metric.id,
    metric_value: metric.value,
    metric_delta: metric.delta,
    metric_rating: metric.rating || getMetricRating(metric.name, metric.value),
    non_interaction: true, // Doesn't affect bounce rate
  });
}

/**
 * Main handler for Web Vitals metrics
 * Stable reference to prevent duplicate reporting
 */
const handleWebVitals = (metric: WebVitalsMetric): void => {
  // Log in development
  if (process.env.NODE_ENV === 'development') {
    logWebVitalsToConsole(metric);
  }

  // Send to custom analytics endpoint
  sendWebVitalsToAnalytics(metric);

  // Send to Google Analytics
  sendToGoogleAnalytics(metric);
};

/**
 * WebVitals component - tracks Core Web Vitals metrics
 *
 * Metrics tracked:
 * - LCP (Largest Contentful Paint) - Loading performance
 * - FID (First Input Delay) - Interactivity
 * - CLS (Cumulative Layout Shift) - Visual stability
 * - INP (Interaction to Next Paint) - Responsiveness
 * - FCP (First Contentful Paint) - Perceived loading
 * - TTFB (Time to First Byte) - Server response
 *
 * @see https://web.dev/vitals/
 */
export function WebVitals() {
  useReportWebVitals(handleWebVitals);
  return null;
}

/**
 * Type for Google Analytics gtag function
 */
declare global {
  namespace Gtag {
    interface Gtag {
      (
        command: 'event',
        eventName: string,
        eventParameters?: {
          [key: string]: string | number | boolean | undefined;
        }
      ): void;
    }
  }
}
