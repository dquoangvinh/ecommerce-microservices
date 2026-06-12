import { config } from '@/config';
import {
  resilientFetch,
  TIMEOUT_PRESETS,
  type RetryConfig,
} from '@/lib/fetch';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  headers?: Record<string, string>;
  body?: unknown;
  token?: string;
  cache?: RequestCache;
  next?: NextFetchRequestConfig;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Retry configuration */
  retry?: RetryConfig;
  /** Skip offline check (useful for server-side requests) */
  skipOfflineCheck?: boolean;
}

class ApiError extends Error {
  constructor(
    public status: number,
    public statusText: string,
    public data?: unknown
  ) {
    super(`API Error: ${status} ${statusText}`);
    this.name = 'ApiError';
  }
}

async function request<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    headers = {},
    body,
    token,
    cache,
    next,
    timeout = TIMEOUT_PRESETS.standard,
    retry = {},
    skipOfflineCheck = false,
  } = options;

  // Always use full API URL (direct to Gateway)
  // Next.js rewrite proxy can return spurious 400 errors in dev mode
  const baseUrl = config.apiBaseUrl;
  const url = endpoint.startsWith('http')
    ? endpoint
    : `${baseUrl}${endpoint}`;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (token) {
    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions: RequestInit & { next?: NextFetchRequestConfig } = {
    method,
    headers: requestHeaders,
    cache,
    next,
  };

  if (body && method !== 'GET') {
    fetchOptions.body = JSON.stringify(body);
  }

  // Use resilient fetch with retry and timeout
  const response = await resilientFetch(url, {
    ...fetchOptions,
    timeout,
    retry: {
      maxRetries: method === 'GET' ? 3 : 1, // Only retry GETs multiple times by default
      ...retry,
    },
    offlineCheck: !skipOfflineCheck,
  });

  if (!response.ok) {
    // 401 handling: DO NOT auto-redirect to signin — proxy.ts already guards
    // protected routes. Auto-redirecting here created loops when public pages
    // called an endpoint that returned 401 (the redirect would bounce the
    // user to Keycloak and back, re-triggering the same 401).
    // Callers of protected endpoints should handle 401 in their error UI.
    let errorData;
    try {
      errorData = await response.json();
    } catch {
      errorData = null;
    }
    throw new ApiError(response.status, response.statusText, errorData);
  }

  // Handle empty responses
  const text = await response.text();
  if (!text) {
    return {} as T;
  }

  return JSON.parse(text) as T;
}

export const api = {
  get: <T>(endpoint: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method'>) =>
    request<T>(endpoint, { ...options, method: 'POST', body }),

  put: <T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method'>) =>
    request<T>(endpoint, { ...options, method: 'PUT', body }),

  patch: <T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method'>) =>
    request<T>(endpoint, { ...options, method: 'PATCH', body }),

  delete: <T>(endpoint: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(endpoint, { ...options, method: 'DELETE' }),
};

export { ApiError };
export { TimeoutError, OfflineError, RateLimitError } from '@/lib/fetch';
export type { RequestOptions };
