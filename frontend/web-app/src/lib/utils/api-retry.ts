/**
 * API Retry Utility
 *
 * Provides exponential backoff retry logic for API calls with:
 * - Configurable max retry attempts
 * - Retry only on network errors (not 4xx)
 * - Progress tracking for UI feedback
 * - Cancellation support
 * - TanStack Query integration
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Retry configuration options
 */
export interface RetryConfig {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries?: number;

  /** Initial delay in milliseconds (default: 1000) */
  initialDelayMs?: number;

  /** Maximum delay in milliseconds (default: 30000) */
  maxDelayMs?: number;

  /** Backoff multiplier (default: 2) */
  backoffMultiplier?: number;

  /** Add random jitter to delay (default: true) */
  jitter?: boolean;

  /** HTTP status codes that should trigger retry (default: [408, 429, 500, 502, 503, 504]) */
  retryableStatusCodes?: number[];

  /** Custom function to determine if error should retry */
  shouldRetry?: (error: unknown, attempt: number) => boolean;

  /** Callback on each retry attempt */
  onRetry?: (attempt: number, delay: number, error: unknown) => void;

  /** Callback when all retries are exhausted */
  onRetriesExhausted?: (error: unknown) => void;
}

/**
 * Retry state for UI feedback
 */
export interface RetryState {
  /** Current attempt number (0 = initial, 1 = first retry) */
  attempt: number;

  /** Total number of retries configured */
  maxRetries: number;

  /** Whether currently retrying */
  isRetrying: boolean;

  /** Delay until next retry in milliseconds */
  nextRetryDelay: number | null;

  /** Last error that occurred */
  lastError: unknown;
}

/**
 * Retry progress callback
 */
export type RetryProgressCallback = (state: RetryState) => void;

/**
 * Cancellation token
 */
export interface CancellationToken {
  /** Whether the operation is cancelled */
  isCancelled: boolean;

  /** Cancel the operation */
  cancel: () => void;

  /** Reset cancellation state */
  reset: () => void;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_CONFIG: Required<Omit<RetryConfig, 'shouldRetry' | 'onRetry' | 'onRetriesExhausted'>> = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  jitter: true,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Calculate exponential backoff delay
 */
export function calculateBackoffDelay(
  attempt: number,
  config: Pick<Required<RetryConfig>, 'initialDelayMs' | 'maxDelayMs' | 'backoffMultiplier' | 'jitter'>
): number {
  const { initialDelayMs, maxDelayMs, backoffMultiplier, jitter } = config;

  // Calculate base delay with exponential backoff
  let delay = initialDelayMs * Math.pow(backoffMultiplier, attempt);

  // Add jitter (0-25% random variation) to prevent thundering herd
  if (jitter) {
    const jitterFactor = 1 + Math.random() * 0.25;
    delay *= jitterFactor;
  }

  // Cap at maximum delay
  return Math.min(delay, maxDelayMs);
}

/**
 * Check if an error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) {
    const message = error.message.toLowerCase();
    return (
      message.includes('network') ||
      message.includes('fetch') ||
      message.includes('failed to fetch') ||
      message.includes('networkerror')
    );
  }

  // Check for abort errors
  if (error instanceof DOMException && error.name === 'AbortError') {
    return false; // Aborts should not retry
  }

  return false;
}

/**
 * Check if an HTTP status code is retryable
 */
export function isRetryableStatus(status: number, retryableStatusCodes: number[]): boolean {
  return retryableStatusCodes.includes(status);
}

/**
 * Check if an error is retryable
 */
export function isRetryableError(
  error: unknown,
  retryableStatusCodes: number[] = DEFAULT_CONFIG.retryableStatusCodes
): boolean {
  // Network errors should retry
  if (isNetworkError(error)) {
    return true;
  }

  // Check Response errors
  if (error instanceof Response) {
    return isRetryableStatus(error.status, retryableStatusCodes);
  }

  // Check error with status property
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: number }).status;
    return isRetryableStatus(status, retryableStatusCodes);
  }

  // 4xx errors should NOT retry (client errors)
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: number }).status;
    if (status >= 400 && status < 500) {
      return false;
    }
  }

  return false;
}

/**
 * Sleep for a specified duration
 */
function sleep(ms: number, cancellationToken?: CancellationToken): Promise<void> {
  return new Promise((resolve, reject) => {
    if (cancellationToken?.isCancelled) {
      reject(new Error('Operation cancelled'));
      return;
    }

    const timeout = setTimeout(resolve, ms);

    // Check for cancellation periodically
    if (cancellationToken) {
      const checkInterval = setInterval(() => {
        if (cancellationToken.isCancelled) {
          clearTimeout(timeout);
          clearInterval(checkInterval);
          reject(new Error('Operation cancelled'));
        }
      }, 100);

      // Clear interval when timeout completes
      setTimeout(() => clearInterval(checkInterval), ms + 10);
    }
  });
}

// =============================================================================
// CANCELLATION TOKEN
// =============================================================================

/**
 * Create a cancellation token for aborting retries
 *
 * @example
 * ```ts
 * const token = createCancellationToken();
 *
 * // In component
 * useEffect(() => {
 *   return () => token.cancel(); // Cancel on unmount
 * }, []);
 *
 * // Make request with retry
 * const result = await fetchWithRetry('/api/data', {}, { cancellationToken: token });
 * ```
 */
export function createCancellationToken(): CancellationToken {
  let isCancelled = false;

  return {
    get isCancelled() {
      return isCancelled;
    },
    cancel() {
      isCancelled = true;
    },
    reset() {
      isCancelled = false;
    },
  };
}

// =============================================================================
// MAIN RETRY FUNCTION
// =============================================================================

/**
 * Execute a function with retry logic
 *
 * @example
 * ```ts
 * const result = await withRetry(
 *   async () => {
 *     const response = await fetch('/api/orders');
 *     if (!response.ok) throw response;
 *     return response.json();
 *   },
 *   {
 *     maxRetries: 3,
 *     onRetry: (attempt, delay) => {
 *       console.log(`Retrying in ${delay}ms (attempt ${attempt})`);
 *     },
 *   }
 * );
 * ```
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  config?: RetryConfig & {
    cancellationToken?: CancellationToken;
    onProgress?: RetryProgressCallback;
  }
): Promise<T> {
  const {
    maxRetries = DEFAULT_CONFIG.maxRetries,
    initialDelayMs = DEFAULT_CONFIG.initialDelayMs,
    maxDelayMs = DEFAULT_CONFIG.maxDelayMs,
    backoffMultiplier = DEFAULT_CONFIG.backoffMultiplier,
    jitter = DEFAULT_CONFIG.jitter,
    retryableStatusCodes = DEFAULT_CONFIG.retryableStatusCodes,
    shouldRetry,
    onRetry,
    onRetriesExhausted,
    cancellationToken,
    onProgress,
  } = config || {};

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // Check cancellation
    if (cancellationToken?.isCancelled) {
      throw new Error('Operation cancelled');
    }

    try {
      // Update progress
      onProgress?.({
        attempt,
        maxRetries,
        isRetrying: attempt > 0,
        nextRetryDelay: null,
        lastError,
      });

      return await fn();
    } catch (error) {
      lastError = error;

      // Check if we should retry
      const canRetry = shouldRetry
        ? shouldRetry(error, attempt)
        : isRetryableError(error, retryableStatusCodes);

      if (!canRetry || attempt >= maxRetries) {
        if (attempt >= maxRetries) {
          onRetriesExhausted?.(error);
        }
        throw error;
      }

      // Calculate delay
      const delay = calculateBackoffDelay(attempt, {
        initialDelayMs,
        maxDelayMs,
        backoffMultiplier,
        jitter,
      });

      // Notify retry
      onRetry?.(attempt + 1, delay, error);

      // Update progress
      onProgress?.({
        attempt: attempt + 1,
        maxRetries,
        isRetrying: true,
        nextRetryDelay: delay,
        lastError: error,
      });

      // Wait before retry
      await sleep(delay, cancellationToken);
    }
  }

  // Should never reach here
  throw lastError;
}

// =============================================================================
// FETCH WITH RETRY
// =============================================================================

/**
 * Fetch wrapper with automatic retry
 *
 * @example
 * ```ts
 * const response = await fetchWithRetry('/api/checkout', {
 *   method: 'POST',
 *   body: JSON.stringify(orderData),
 * }, {
 *   maxRetries: 3,
 *   onRetry: (attempt, delay) => {
 *     toast.info(`Dang thu lai... (${attempt}/${3})`);
 *   },
 * });
 * ```
 */
export async function fetchWithRetry(
  url: string,
  fetchOptions?: RequestInit,
  retryConfig?: RetryConfig & {
    cancellationToken?: CancellationToken;
    onProgress?: RetryProgressCallback;
  }
): Promise<Response> {
  return withRetry(
    async () => {
      const response = await fetch(url, fetchOptions);

      // Throw on error status codes to trigger retry logic
      if (!response.ok) {
        throw response;
      }

      return response;
    },
    retryConfig
  );
}

// =============================================================================
// TANSTACK QUERY INTEGRATION
// =============================================================================

/**
 * Get TanStack Query retry configuration
 *
 * @example
 * ```ts
 * const { data } = useQuery({
 *   queryKey: ['orders'],
 *   queryFn: fetchOrders,
 *   ...getTanStackRetryConfig({
 *     maxRetries: 3,
 *     onRetry: (failureCount, error) => {
 *       console.log(`Query retry ${failureCount}:`, error);
 *     },
 *   }),
 * });
 * ```
 */
export function getTanStackRetryConfig(config?: {
  maxRetries?: number;
  retryableStatusCodes?: number[];
  onRetry?: (failureCount: number, error: unknown) => void;
}) {
  const {
    maxRetries = DEFAULT_CONFIG.maxRetries,
    retryableStatusCodes = DEFAULT_CONFIG.retryableStatusCodes,
    onRetry,
  } = config || {};

  return {
    retry: (failureCount: number, error: unknown) => {
      // Don't retry if max retries reached
      if (failureCount >= maxRetries) {
        return false;
      }

      // Check if error is retryable
      const shouldRetry = isRetryableError(error, retryableStatusCodes);

      if (shouldRetry && onRetry) {
        onRetry(failureCount, error);
      }

      return shouldRetry;
    },
    retryDelay: (attemptIndex: number) => {
      return calculateBackoffDelay(attemptIndex, {
        initialDelayMs: DEFAULT_CONFIG.initialDelayMs,
        maxDelayMs: DEFAULT_CONFIG.maxDelayMs,
        backoffMultiplier: DEFAULT_CONFIG.backoffMultiplier,
        jitter: DEFAULT_CONFIG.jitter,
      });
    },
  };
}

/**
 * Get TanStack Mutation retry configuration
 *
 * @example
 * ```ts
 * const mutation = useMutation({
 *   mutationFn: submitOrder,
 *   ...getTanStackMutationRetryConfig({
 *     maxRetries: 2,
 *   }),
 * });
 * ```
 */
export function getTanStackMutationRetryConfig(config?: {
  maxRetries?: number;
  retryableStatusCodes?: number[];
  onRetry?: (failureCount: number, error: unknown) => void;
}) {
  // Mutations typically need more conservative retry settings
  const {
    maxRetries = 2, // Fewer retries for mutations
    retryableStatusCodes = [408, 500, 502, 503, 504], // Don't retry 429 for mutations
    onRetry,
  } = config || {};

  return getTanStackRetryConfig({
    maxRetries,
    retryableStatusCodes,
    onRetry,
  });
}

// =============================================================================
// RETRY PROGRESS HOOK (for React)
// =============================================================================

/**
 * Create initial retry state
 */
export function createInitialRetryState(maxRetries: number = 3): RetryState {
  return {
    attempt: 0,
    maxRetries,
    isRetrying: false,
    nextRetryDelay: null,
    lastError: null,
  };
}

/**
 * Format retry state for display
 */
export function formatRetryProgress(state: RetryState): string {
  if (!state.isRetrying) {
    return '';
  }

  if (state.nextRetryDelay) {
    const seconds = Math.ceil(state.nextRetryDelay / 1000);
    return `Dang thu lai sau ${seconds} giay... (${state.attempt}/${state.maxRetries})`;
  }

  return `Dang thu lai... (${state.attempt}/${state.maxRetries})`;
}

/**
 * Get retry button text based on state
 */
export function getRetryButtonText(state: RetryState): string {
  if (state.isRetrying) {
    return `Dang thu lai (${state.attempt}/${state.maxRetries})...`;
  }
  return 'Thu lai';
}

// =============================================================================
// EXPORTS
// =============================================================================

export { DEFAULT_CONFIG as RETRY_DEFAULTS };
