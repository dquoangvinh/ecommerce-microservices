/**
 * Fetch Utilities
 *
 * Provides resilient HTTP request utilities:
 * - Retry logic with exponential backoff
 * - Request timeout handling
 * - Offline detection
 *
 * @example
 * ```ts
 * import { resilientFetch, TIMEOUT_PRESETS } from '@/lib/fetch';
 *
 * // Basic usage with retry and timeout
 * const response = await resilientFetch('/api/data', {
 *   timeout: TIMEOUT_PRESETS.standard,
 *   retry: { maxRetries: 3 },
 * });
 *
 * // Using the React hook
 * function MyComponent() {
 *   const isOnline = useOnlineStatus();
 *   // ...
 * }
 * ```
 */

export {
  withRetry,
  createRetryFetch,
  retryFetch,
  calculateBackoffDelay,
  isRetryableError,
  parseRetryAfterHeader,
  RateLimitError,
  type RetryConfig,
} from './retry';

export {
  fetchWithTimeout,
  withTimeout,
  createTimeoutController,
  TimeoutError,
  TIMEOUT_PRESETS,
  type TimeoutConfig,
} from './timeout';

export {
  useOnlineStatus,
  useNetworkStatus,
  useOfflineQueue,
  offlineAwareFetch,
  isOnline,
  OfflineError,
  type NetworkStatus,
  type QueuedOperation,
} from './offline';

import { withRetry, type RetryConfig } from './retry';
import { fetchWithTimeout, TIMEOUT_PRESETS, type TimeoutConfig } from './timeout';
import { offlineAwareFetch, isOnline, OfflineError } from './offline';

export interface ResilientFetchConfig extends TimeoutConfig {
  retry?: RetryConfig;
  /** Check offline status before request (default: true, client-side only) */
  offlineCheck?: boolean;
}

/**
 * Resilient fetch that combines retry, timeout, and offline detection
 *
 * @param input - Request URL or Request object
 * @param init - Fetch options with additional resilience config
 * @returns Promise<Response>
 *
 * @example
 * ```ts
 * // With all features
 * const response = await resilientFetch('/api/data', {
 *   method: 'POST',
 *   body: JSON.stringify({ foo: 'bar' }),
 *   timeout: 10000,
 *   retry: { maxRetries: 3, onRetry: (n, e, d) => console.log(`Retry ${n}`) },
 *   offlineCheck: true,
 * });
 * ```
 */
export async function resilientFetch(
  input: RequestInfo | URL,
  init?: RequestInit & ResilientFetchConfig
): Promise<Response> {
  const {
    timeout = TIMEOUT_PRESETS.standard,
    timeoutMessage,
    retry = {},
    offlineCheck = true,
    ...fetchInit
  } = init || {};

  // Check offline status (client-side only)
  if (offlineCheck && typeof window !== 'undefined' && !isOnline()) {
    throw new OfflineError();
  }

  // Combine retry and timeout
  return withRetry(
    () => fetchWithTimeout(input, { ...fetchInit, timeout, timeoutMessage }),
    retry,
    fetchInit?.signal ?? undefined
  );
}

/**
 * Create a pre-configured resilient fetch instance
 */
export function createResilientFetch(defaultConfig: ResilientFetchConfig = {}) {
  return (input: RequestInfo | URL, init?: RequestInit & ResilientFetchConfig) =>
    resilientFetch(input, { ...defaultConfig, ...init });
}
