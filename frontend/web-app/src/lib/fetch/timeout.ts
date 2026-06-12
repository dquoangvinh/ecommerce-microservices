/**
 * Request Timeout Utilities
 *
 * Provides timeout handling for fetch requests.
 */

export interface TimeoutConfig {
  /** Timeout in milliseconds (default: 30000 = 30 seconds) */
  timeout?: number;
  /** Custom timeout error message */
  timeoutMessage?: string;
}

const DEFAULT_TIMEOUT = 30000; // 30 seconds

/**
 * Custom timeout error class
 */
export class TimeoutError extends Error {
  constructor(message = 'Request timed out') {
    super(message);
    this.name = 'TimeoutError';
  }
}

/**
 * Create an AbortController that auto-aborts after a timeout
 */
export function createTimeoutController(
  timeout: number = DEFAULT_TIMEOUT,
  existingSignal?: AbortSignal
): { controller: AbortController; cleanup: () => void } {
  const controller = new AbortController();

  // Set up timeout
  const timeoutId = setTimeout(() => {
    controller.abort(new TimeoutError(`Request timed out after ${timeout}ms`));
  }, timeout);

  // If there's an existing signal, link them
  if (existingSignal) {
    existingSignal.addEventListener('abort', () => {
      clearTimeout(timeoutId);
      controller.abort(existingSignal.reason);
    });
  }

  const cleanup = () => {
    clearTimeout(timeoutId);
  };

  return { controller, cleanup };
}

/**
 * Fetch with timeout support
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit & TimeoutConfig
): Promise<Response> {
  const { timeout = DEFAULT_TIMEOUT, timeoutMessage, ...fetchInit } = init || {};

  const { controller, cleanup } = createTimeoutController(timeout, fetchInit?.signal ?? undefined);

  try {
    const response = await fetch(input, {
      ...fetchInit,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    // Convert abort error to timeout error if it was a timeout
    if (error instanceof DOMException && error.name === 'AbortError') {
      if (controller.signal.reason instanceof TimeoutError) {
        throw controller.signal.reason;
      }
      // Check if it was aborted due to timeout
      const reason = controller.signal.reason;
      if (reason && typeof reason === 'object' && 'name' in reason && reason.name === 'TimeoutError') {
        throw new TimeoutError(timeoutMessage || `Request timed out after ${timeout}ms`);
      }
    }
    throw error;
  } finally {
    cleanup();
  }
}

/**
 * Wrap a promise with a timeout
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeout: number = DEFAULT_TIMEOUT,
  message?: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new TimeoutError(message || `Operation timed out after ${timeout}ms`));
    }, timeout);

    promise
      .then((result) => {
        clearTimeout(timeoutId);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        reject(error);
      });
  });
}

/**
 * Default timeout values for different operation types
 */
export const TIMEOUT_PRESETS = {
  /** Quick operations like health checks */
  fast: 5000,
  /** Standard API calls */
  standard: 30000,
  /** File uploads */
  upload: 120000,
  /** Long-running operations */
  long: 300000,
} as const;
