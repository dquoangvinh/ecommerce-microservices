'use client';

import { useEffect, useRef, useCallback } from 'react';

/**
 * Performance metric types for checkout flow
 */
export interface CheckoutMetrics {
  // Core Web Vitals
  pageLoadTime: number | null;
  timeToInteractive: number | null;
  largestContentfulPaint: number | null;
  firstInputDelay: number | null;
  cumulativeLayoutShift: number | null;

  // Checkout-specific metrics
  checkoutStartTime: number | null;
  stepLoadTimes: Record<string, number>;
  apiResponseTimes: Record<string, number[]>;
  totalCheckoutTime: number | null;

  // Performance budget status
  withinBudget: boolean;
  budgetWarnings: string[];
}

/**
 * Performance budget thresholds (in milliseconds)
 */
export const PERFORMANCE_BUDGET = {
  pageLoad: 3000, // 3 seconds max
  timeToInteractive: 3500, // 3.5 seconds max
  largestContentfulPaint: 2500, // 2.5 seconds max
  firstInputDelay: 100, // 100ms max
  cumulativeLayoutShift: 0.1, // 0.1 max
  apiResponse: 2000, // 2 seconds max per API call
  stepTransition: 500, // 500ms max for step transitions
  totalCheckout: 120000, // 2 minutes max for entire checkout
} as const;

/**
 * Metric storage for current session
 */
let currentMetrics: CheckoutMetrics = {
  pageLoadTime: null,
  timeToInteractive: null,
  largestContentfulPaint: null,
  firstInputDelay: null,
  cumulativeLayoutShift: null,
  checkoutStartTime: null,
  stepLoadTimes: {},
  apiResponseTimes: {},
  totalCheckoutTime: null,
  withinBudget: true,
  budgetWarnings: [],
};

/**
 * Reset all metrics (e.g., for a new checkout session)
 */
export function resetCheckoutMetrics(): void {
  currentMetrics = {
    pageLoadTime: null,
    timeToInteractive: null,
    largestContentfulPaint: null,
    firstInputDelay: null,
    cumulativeLayoutShift: null,
    checkoutStartTime: null,
    stepLoadTimes: {},
    apiResponseTimes: {},
    totalCheckoutTime: null,
    withinBudget: true,
    budgetWarnings: [],
  };
}

/**
 * Measure checkout page metrics
 * Tracks page load, TTI, LCP and other Core Web Vitals
 */
export function measureCheckoutMetrics(): CheckoutMetrics {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return currentMetrics;
  }

  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;

  // Page load time
  if (navigation) {
    currentMetrics.pageLoadTime = navigation.loadEventEnd - navigation.startTime;
  }

  // Time to Interactive (approximation using domInteractive)
  if (navigation) {
    currentMetrics.timeToInteractive = navigation.domInteractive - navigation.startTime;
  }

  // Use PerformanceObserver for LCP if available
  if ('PerformanceObserver' in window) {
    try {
      // LCP observer
      const lcpObserver = new PerformanceObserver((entryList) => {
        const entries = entryList.getEntries();
        const lastEntry = entries[entries.length - 1] as PerformanceEntry & { startTime: number };
        if (lastEntry) {
          currentMetrics.largestContentfulPaint = lastEntry.startTime;
          checkPerformanceBudget();
        }
      });
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });

      // FID observer
      const fidObserver = new PerformanceObserver((entryList) => {
        const entries = entryList.getEntries();
        const firstEntry = entries[0] as PerformanceEntry & { processingStart: number; startTime: number };
        if (firstEntry) {
          currentMetrics.firstInputDelay = firstEntry.processingStart - firstEntry.startTime;
          checkPerformanceBudget();
        }
      });
      fidObserver.observe({ type: 'first-input', buffered: true });

      // CLS observer
      let clsValue = 0;
      const clsObserver = new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          const layoutShiftEntry = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
          if (!layoutShiftEntry.hadRecentInput) {
            clsValue += layoutShiftEntry.value;
          }
        }
        currentMetrics.cumulativeLayoutShift = clsValue;
        checkPerformanceBudget();
      });
      clsObserver.observe({ type: 'layout-shift', buffered: true });
    } catch (e) {
      // PerformanceObserver not supported for these types
      console.debug('Performance observers not fully supported:', e);
    }
  }

  checkPerformanceBudget();
  return currentMetrics;
}

/**
 * Start checkout session timing
 */
export function startCheckoutTimer(): void {
  currentMetrics.checkoutStartTime = performance.now();
}

/**
 * Record step load time
 */
export function recordStepTime(stepName: string): void {
  if (currentMetrics.checkoutStartTime === null) {
    startCheckoutTimer();
  }
  currentMetrics.stepLoadTimes[stepName] = performance.now();
}

/**
 * Calculate step transition time
 */
export function getStepTransitionTime(fromStep: string, toStep: string): number | null {
  const fromTime = currentMetrics.stepLoadTimes[fromStep];
  const toTime = currentMetrics.stepLoadTimes[toStep];

  if (fromTime === undefined || toTime === undefined) {
    return null;
  }

  return toTime - fromTime;
}

/**
 * Record API response time
 */
export function recordApiTime(endpoint: string, duration: number): void {
  if (!currentMetrics.apiResponseTimes[endpoint]) {
    currentMetrics.apiResponseTimes[endpoint] = [];
  }
  currentMetrics.apiResponseTimes[endpoint].push(duration);

  // Check if API call exceeded budget
  if (duration > PERFORMANCE_BUDGET.apiResponse) {
    const warning = `API ${endpoint} qua cham: ${duration.toFixed(0)}ms (budget: ${PERFORMANCE_BUDGET.apiResponse}ms)`;
    if (!currentMetrics.budgetWarnings.includes(warning)) {
      currentMetrics.budgetWarnings.push(warning);
    }
    currentMetrics.withinBudget = false;
  }
}

/**
 * Complete checkout and calculate total time
 */
export function completeCheckoutTiming(): number | null {
  if (currentMetrics.checkoutStartTime === null) {
    return null;
  }

  currentMetrics.totalCheckoutTime = performance.now() - currentMetrics.checkoutStartTime;
  checkPerformanceBudget();

  return currentMetrics.totalCheckoutTime;
}

/**
 * Check if metrics are within performance budget
 * Warns if any metric exceeds threshold
 */
export function checkPerformanceBudget(): { withinBudget: boolean; warnings: string[] } {
  const warnings: string[] = [];

  // Page load time
  if (currentMetrics.pageLoadTime !== null && currentMetrics.pageLoadTime > PERFORMANCE_BUDGET.pageLoad) {
    warnings.push(
      `Thoi gian tai trang qua cham: ${currentMetrics.pageLoadTime.toFixed(0)}ms (budget: ${PERFORMANCE_BUDGET.pageLoad}ms)`
    );
  }

  // Time to Interactive
  if (
    currentMetrics.timeToInteractive !== null &&
    currentMetrics.timeToInteractive > PERFORMANCE_BUDGET.timeToInteractive
  ) {
    warnings.push(
      `TTI qua cham: ${currentMetrics.timeToInteractive.toFixed(0)}ms (budget: ${PERFORMANCE_BUDGET.timeToInteractive}ms)`
    );
  }

  // LCP
  if (
    currentMetrics.largestContentfulPaint !== null &&
    currentMetrics.largestContentfulPaint > PERFORMANCE_BUDGET.largestContentfulPaint
  ) {
    warnings.push(
      `LCP qua cham: ${currentMetrics.largestContentfulPaint.toFixed(0)}ms (budget: ${PERFORMANCE_BUDGET.largestContentfulPaint}ms)`
    );
  }

  // FID
  if (
    currentMetrics.firstInputDelay !== null &&
    currentMetrics.firstInputDelay > PERFORMANCE_BUDGET.firstInputDelay
  ) {
    warnings.push(
      `FID qua cham: ${currentMetrics.firstInputDelay.toFixed(0)}ms (budget: ${PERFORMANCE_BUDGET.firstInputDelay}ms)`
    );
  }

  // CLS
  if (
    currentMetrics.cumulativeLayoutShift !== null &&
    currentMetrics.cumulativeLayoutShift > PERFORMANCE_BUDGET.cumulativeLayoutShift
  ) {
    warnings.push(
      `CLS qua cao: ${currentMetrics.cumulativeLayoutShift.toFixed(3)} (budget: ${PERFORMANCE_BUDGET.cumulativeLayoutShift})`
    );
  }

  // Total checkout time
  if (
    currentMetrics.totalCheckoutTime !== null &&
    currentMetrics.totalCheckoutTime > PERFORMANCE_BUDGET.totalCheckout
  ) {
    warnings.push(
      `Checkout qua cham: ${(currentMetrics.totalCheckoutTime / 1000).toFixed(1)}s (budget: ${PERFORMANCE_BUDGET.totalCheckout / 1000}s)`
    );
  }

  currentMetrics.budgetWarnings = warnings;
  currentMetrics.withinBudget = warnings.length === 0;

  return { withinBudget: warnings.length === 0, warnings };
}

/**
 * Report performance metrics to analytics
 */
export function reportPerformance(
  analyticsEndpoint?: string,
  additionalData?: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;

  const reportData = {
    ...currentMetrics,
    ...additionalData,
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent,
    url: window.location.href,
    connection: (navigator as unknown as { connection?: { effectiveType?: string } }).connection?.effectiveType,
  };

  // Log to console in development
  if (process.env.NODE_ENV === 'development') {
    console.log('[Checkout Performance]', reportData);
    if (!currentMetrics.withinBudget) {
      console.warn('[Performance Budget Exceeded]', currentMetrics.budgetWarnings);
    }
  }

  // Send to analytics endpoint if provided
  if (analyticsEndpoint) {
    // Use navigator.sendBeacon for reliable delivery
    if (navigator.sendBeacon) {
      navigator.sendBeacon(analyticsEndpoint, JSON.stringify(reportData));
    } else {
      // Fallback to fetch
      fetch(analyticsEndpoint, {
        method: 'POST',
        body: JSON.stringify(reportData),
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
      }).catch(() => {
        // Ignore errors on analytics reporting
      });
    }
  }
}

/**
 * Get current performance metrics
 */
export function getCheckoutMetrics(): CheckoutMetrics {
  return { ...currentMetrics };
}

// ============================================
// Debounce and Throttle Utilities
// ============================================

/**
 * Debounce function for form inputs
 * Delays execution until after wait milliseconds have elapsed since last call
 */
export function debounce<T extends (...args: Parameters<T>) => ReturnType<T>>(
  fn: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, wait);
  };
}

/**
 * Throttle function for scroll/resize handlers
 * Ensures function is called at most once per wait milliseconds
 */
export function throttle<T extends (...args: Parameters<T>) => ReturnType<T>>(
  fn: T,
  wait: number
): (...args: Parameters<T>) => void {
  let isThrottled = false;
  let savedArgs: Parameters<T> | null = null;

  return (...args: Parameters<T>) => {
    if (isThrottled) {
      savedArgs = args;
      return;
    }

    fn(...args);
    isThrottled = true;

    setTimeout(() => {
      isThrottled = false;
      if (savedArgs !== null) {
        fn(...savedArgs);
        savedArgs = null;
      }
    }, wait);
  };
}

/**
 * Debounced throttle - hybrid approach
 * Throttles during rapid calls but ensures final call is made
 */
export function debouncedThrottle<T extends (...args: Parameters<T>) => ReturnType<T>>(
  fn: T,
  wait: number,
  maxWait: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastCallTime = 0;
  let lastInvokeTime = 0;

  return (...args: Parameters<T>) => {
    const now = Date.now();

    // Clear existing timeout
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }

    // Check if maxWait has been exceeded
    if (now - lastInvokeTime >= maxWait) {
      fn(...args);
      lastInvokeTime = now;
      return;
    }

    lastCallTime = now;

    // Set debounce timeout
    timeoutId = setTimeout(() => {
      fn(...args);
      lastInvokeTime = Date.now();
      timeoutId = null;
    }, wait);
  };
}

// ============================================
// Request Deduplication
// ============================================

/**
 * Request cache for deduplication
 */
const requestCache = new Map<string, {
  promise: Promise<unknown>;
  timestamp: number;
}>();

const REQUEST_CACHE_TTL = 5000; // 5 seconds

/**
 * Deduplicate concurrent requests with the same key
 * Returns cached promise if identical request is in flight
 */
export function deduplicateRequest<T>(
  key: string,
  requestFn: () => Promise<T>,
  ttl: number = REQUEST_CACHE_TTL
): Promise<T> {
  const cached = requestCache.get(key);
  const now = Date.now();

  // Return cached promise if still valid
  if (cached && now - cached.timestamp < ttl) {
    return cached.promise as Promise<T>;
  }

  // Create new request
  const promise = requestFn().finally(() => {
    // Clean up after request completes (with delay to handle race conditions)
    setTimeout(() => {
      const current = requestCache.get(key);
      if (current && current.promise === promise) {
        requestCache.delete(key);
      }
    }, ttl);
  });

  // Cache the promise
  requestCache.set(key, { promise, timestamp: now });

  return promise;
}

/**
 * Clear request cache
 */
export function clearRequestCache(): void {
  requestCache.clear();
}

/**
 * Create a request deduplicator for a specific endpoint
 */
export function createRequestDeduplicator<TParams, TResult>(
  keyFn: (params: TParams) => string,
  requestFn: (params: TParams) => Promise<TResult>,
  ttl?: number
) {
  return (params: TParams): Promise<TResult> => {
    const key = keyFn(params);
    return deduplicateRequest(key, () => requestFn(params), ttl);
  };
}

// ============================================
// React Hooks for Performance
// ============================================

/**
 * Hook to measure and report checkout performance
 */
export function useCheckoutPerformance(analyticsEndpoint?: string) {
  const metricsInitialized = useRef(false);

  useEffect(() => {
    if (metricsInitialized.current) return;
    metricsInitialized.current = true;

    // Measure metrics after page load
    const measureAfterLoad = () => {
      measureCheckoutMetrics();
      startCheckoutTimer();
    };

    if (document.readyState === 'complete') {
      measureAfterLoad();
    } else {
      window.addEventListener('load', measureAfterLoad, { once: true });
    }

    // Report metrics when page unloads
    const handleUnload = () => {
      completeCheckoutTiming();
      reportPerformance(analyticsEndpoint);
    };

    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [analyticsEndpoint]);

  // Track step changes
  const trackStep = useCallback((stepName: string) => {
    recordStepTime(stepName);
  }, []);

  // Track API calls
  const trackApi = useCallback((endpoint: string, duration: number) => {
    recordApiTime(endpoint, duration);
  }, []);

  // Get current metrics
  const getMetrics = useCallback(() => {
    return getCheckoutMetrics();
  }, []);

  return {
    trackStep,
    trackApi,
    getMetrics,
    checkBudget: checkPerformanceBudget,
  };
}

/**
 * Hook for debounced input value
 */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const previousValue = useRef<T>(value);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    timeoutRef.current = setTimeout(() => {
      previousValue.current = value;
    }, delay);

    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [value, delay]);

  return previousValue.current;
}

/**
 * Hook for throttled callback
 */
export function useThrottledCallback<T extends (...args: Parameters<T>) => ReturnType<T>>(
  callback: T,
  delay: number
): T {
  const throttledFn = useRef<T | null>(null);

  if (throttledFn.current === null) {
    throttledFn.current = throttle(callback, delay) as unknown as T;
  }

  return throttledFn.current;
}

/**
 * Hook for request deduplication
 */
export function useDeduplicatedRequest<TParams, TResult>(
  keyFn: (params: TParams) => string,
  requestFn: (params: TParams) => Promise<TResult>,
  ttl?: number
) {
  const deduplicatorRef = useRef<ReturnType<typeof createRequestDeduplicator<TParams, TResult>> | null>(null);

  if (deduplicatorRef.current === null) {
    deduplicatorRef.current = createRequestDeduplicator(keyFn, requestFn, ttl);
  }

  return deduplicatorRef.current;
}
