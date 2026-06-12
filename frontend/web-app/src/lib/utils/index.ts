// Lazy loading utilities
export { lazyLoad, clientOnly } from './lazy-load';

// Debounce utilities
export { useDebounce, useDebouncedCallback, debounce } from './debounce';

// Form helper utilities
export * from './form-helpers';

// Lazy payment SDK loading (Phase 10.1)
export {
  loadMoMoSDK,
  loadZaloPaySDK,
  loadVNPaySDK,
  loadPaymentSDK,
  isPaymentSDKLoaded,
  isPaymentSDKLoading,
  preloadPaymentSDK,
  cleanupPaymentSDK,
  cleanupAllPaymentSDKs,
  usePaymentSDK,
  usePaymentSDKPreloader,
  getPaymentMethodName,
  getPaymentMethodLogo,
} from './lazy-payment-sdks';
export type {
  PaymentSDKType,
  PaymentSDK,
  PaymentSDKConfig,
  PaymentSDKSkeletonProps,
} from './lazy-payment-sdks';

// Checkout performance utilities (Phase 10.1)
export {
  // Metrics
  measureCheckoutMetrics,
  resetCheckoutMetrics,
  startCheckoutTimer,
  recordStepTime,
  getStepTransitionTime,
  recordApiTime,
  completeCheckoutTiming,
  checkPerformanceBudget,
  reportPerformance,
  getCheckoutMetrics,
  PERFORMANCE_BUDGET,
  // Debounce/Throttle
  debounce as performanceDebounce,
  throttle,
  debouncedThrottle,
  // Request deduplication
  deduplicateRequest,
  clearRequestCache,
  createRequestDeduplicator,
  // Hooks
  useCheckoutPerformance,
  useDebouncedValue,
  useThrottledCallback,
  useDeduplicatedRequest,
} from './checkout-performance';
export type { CheckoutMetrics } from './checkout-performance';

// Error message utilities
export * from './error-messages';

// API retry utilities (Phase 10.2)
export {
  withRetry,
  fetchWithRetry,
  calculateBackoffDelay,
  isNetworkError,
  isRetryableStatus,
  isRetryableError,
  createCancellationToken,
  getTanStackRetryConfig,
  getTanStackMutationRetryConfig,
  createInitialRetryState,
  formatRetryProgress,
  getRetryButtonText,
  RETRY_DEFAULTS,
} from './api-retry';
export type {
  RetryConfig,
  RetryState,
  RetryProgressCallback,
  CancellationToken,
} from './api-retry';
