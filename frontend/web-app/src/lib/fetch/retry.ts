/**
 * Retry Logic with Exponential Backoff
 *
 * Provides resilient HTTP requests with:
 * - Configurable retry attempts
 * - Exponential backoff with jitter
 * - Retryable status code detection
 * - AbortController support
 * - Proper 429 handling with Retry-After header support
 *
 * @see https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
 */

/**
 * Error thrown when rate limited (HTTP 429)
 * Contains information from Retry-After header if available
 */
export class RateLimitError extends Error {
  public readonly retryAfterMs: number | null;
  public readonly status = 429;

  constructor(message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Parse Retry-After header value
 * Supports both seconds format and HTTP-date format
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After
 */
export function parseRetryAfterHeader(headerValue: string | null): number | null {
  if (!headerValue) return null;

  // Try parsing as seconds (e.g., "120")
  const seconds = parseInt(headerValue, 10);
  if (!isNaN(seconds) && seconds >= 0) {
    return seconds * 1000; // Convert to milliseconds
  }

  // Try parsing as HTTP-date (e.g., "Wed, 21 Oct 2025 07:28:00 GMT")
  const date = Date.parse(headerValue);
  if (!isNaN(date)) {
    const delayMs = date - Date.now();
    return delayMs > 0 ? delayMs : null;
  }

  return null;
}

export interface RetryConfig {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries?: number;
  /** Initial delay in milliseconds (default: 1000) */
  initialDelay?: number;
  /** Maximum delay in milliseconds (default: 30000) */
  maxDelay?: number;
  /** Backoff multiplier (default: 2) */
  backoffMultiplier?: number;
  /** Add random jitter to prevent thundering herd (default: true) */
  jitter?: boolean;
  /**
   * HTTP status codes that should trigger automatic retry.
   * NOTE: 429 is NOT included by default - it requires special handling
   * with Retry-After header. Use RateLimitError for 429 responses.
   * @default [408, 500, 502, 503, 504]
   */
  retryableStatuses?: number[];
  /** Retry on network errors (default: true) */
  retryOnNetworkError?: boolean;
  /** Callback when a retry occurs */
  onRetry?: (attempt: number, error: Error, delay: number) => void;
}

const DEFAULT_RETRY_CONFIG: Required<RetryConfig> = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 30000,
  backoffMultiplier: 2,
  jitter: true,
  // 429 is NOT included - it requires Retry-After header handling, not immediate retry
  // @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
  retryableStatuses: [408, 500, 502, 503, 504],
  retryOnNetworkError: true,
  onRetry: () => {},
};

/**
 * Calculate delay for the next retry attempt with exponential backoff
 */
export function calculateBackoffDelay(
  attempt: number,
  config: Required<RetryConfig>
): number {
  const { initialDelay, maxDelay, backoffMultiplier, jitter } = config;

  // Exponential backoff: delay = initialDelay * (multiplier ^ attempt)
  let delay = initialDelay * Math.pow(backoffMultiplier, attempt);

  // Cap at maxDelay
  delay = Math.min(delay, maxDelay);

  // Add jitter (random factor between 0 and 1)
  if (jitter) {
    const jitterFactor = 0.5 + Math.random(); // 0.5 to 1.5
    delay = Math.floor(delay * jitterFactor);
  }

  return delay;
}

/**
 * Check if an error is retryable
 */
export function isRetryableError(
  error: unknown,
  config: Required<RetryConfig>
): boolean {
  // Network errors (no response)
  if (config.retryOnNetworkError) {
    if (error instanceof TypeError) {
      // "Failed to fetch" or similar network errors
      return true;
    }
  }

  // Check if it's a Response-like error with status
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: number }).status;
    return config.retryableStatuses.includes(status);
  }

  return false;
}

/**
 * Sleep for a specified duration
 */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);

    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    }
  });
}

/**
 * Execute a function with retry logic
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  userConfig: RetryConfig = {},
  signal?: AbortSignal
): Promise<T> {
  const config: Required<RetryConfig> = { ...DEFAULT_RETRY_CONFIG, ...userConfig };
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    // Check if aborted before attempting
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry if it's the last attempt
      if (attempt === config.maxRetries) {
        break;
      }

      // Don't retry if error is not retryable
      if (!isRetryableError(error, config)) {
        break;
      }

      // Don't retry if aborted
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      // Calculate delay and wait
      const delay = calculateBackoffDelay(attempt, config);
      config.onRetry(attempt + 1, lastError, delay);

      await sleep(delay, signal);
    }
  }

  throw lastError;
}

/**
 * Create a retryable fetch function
 */
export function createRetryFetch(defaultConfig: RetryConfig = {}) {
  return async function retryFetch(
    input: RequestInfo | URL,
    init?: RequestInit & { retry?: RetryConfig }
  ): Promise<Response> {
    const { retry: userRetryConfig, ...fetchInit } = init || {};
    const retryConfig = { ...defaultConfig, ...userRetryConfig };

    return withRetry(
      async () => {
        const response = await fetch(input, fetchInit);

        if (!response.ok) {
          // Handle 429 specially - DO NOT retry immediately
          // Server is telling us to slow down, respect Retry-After header
          // @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
          if (response.status === 429) {
            const retryAfter = parseRetryAfterHeader(response.headers.get('Retry-After'));
            throw new RateLimitError(
              `Rate limited: ${response.statusText}. ${retryAfter ? `Retry after ${retryAfter / 1000}s` : 'Please slow down.'}`,
              retryAfter
            );
          }

          // Throw error for other retryable status codes to trigger retry
          const config: Required<RetryConfig> = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
          if (config.retryableStatuses.includes(response.status)) {
            const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
            (error as Error & { status: number }).status = response.status;
            throw error;
          }
        }

        return response;
      },
      retryConfig,
      fetchInit?.signal ?? undefined
    );
  };
}

/**
 * Default retry fetch instance
 */
export const retryFetch = createRetryFetch();
