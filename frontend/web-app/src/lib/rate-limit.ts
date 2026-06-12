/**
 * Simple in-memory rate limiter for Next.js API routes.
 *
 * NOTE: This is a development/single-instance rate limiter.
 * For production with multiple instances, use Redis-based rate limiting
 * (e.g., @upstash/ratelimit or ioredis).
 *
 * @example
 * ```ts
 * const limiter = createRateLimiter({ limit: 5, windowMs: 60000 });
 *
 * export async function POST(request: NextRequest) {
 *   const ip = getClientIp(request);
 *   const { success, remaining, reset } = limiter.check(ip);
 *
 *   if (!success) {
 *     return NextResponse.json(
 *       { error: 'Too many requests' },
 *       { status: 429, headers: { 'Retry-After': String(reset) } }
 *     );
 *   }
 *   // ... handle request
 * }
 * ```
 */

export interface RateLimitOptions {
  /** Maximum number of requests per window */
  limit: number;
  /** Time window in milliseconds */
  windowMs: number;
  /** Key prefix for identifying different limiters */
  prefix?: string;
}

export interface RateLimitResult {
  /** Whether the request is allowed */
  success: boolean;
  /** Number of remaining requests in current window */
  remaining: number;
  /** Seconds until rate limit resets */
  reset: number;
  /** Total limit per window */
  limit: number;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory store for rate limit entries
const store = new Map<string, RateLimitEntry>();

// Cleanup interval to remove expired entries
let cleanupInterval: NodeJS.Timeout | null = null;

/**
 * Start the cleanup interval to remove expired entries.
 */
function startCleanup(windowMs: number): void {
  if (cleanupInterval) return;

  cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (now >= entry.resetTime) {
        store.delete(key);
      }
    }
  }, Math.max(windowMs, 60000)); // Cleanup at least every minute

  // Don't prevent Node.js from exiting
  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }
}

/**
 * Create a rate limiter instance.
 *
 * @param options - Rate limit configuration
 * @returns Rate limiter with check method
 */
export function createRateLimiter(options: RateLimitOptions) {
  const { limit, windowMs, prefix = 'rl' } = options;

  // Start cleanup on first limiter creation
  startCleanup(windowMs);

  return {
    /**
     * Check if a request should be allowed.
     *
     * @param key - Unique identifier (usually IP address)
     * @returns Rate limit result
     */
    check(key: string): RateLimitResult {
      const fullKey = `${prefix}:${key}`;
      const now = Date.now();

      let entry = store.get(fullKey);

      // Create new entry or reset if expired
      if (!entry || now >= entry.resetTime) {
        entry = {
          count: 0,
          resetTime: now + windowMs,
        };
        store.set(fullKey, entry);
      }

      // Increment count
      entry.count++;

      const remaining = Math.max(0, limit - entry.count);
      const reset = Math.ceil((entry.resetTime - now) / 1000);

      return {
        success: entry.count <= limit,
        remaining,
        reset,
        limit,
      };
    },

    /**
     * Reset the rate limit for a specific key.
     *
     * @param key - Unique identifier to reset
     */
    reset(key: string): void {
      const fullKey = `${prefix}:${key}`;
      store.delete(fullKey);
    },

    /**
     * Get current usage for a key without incrementing.
     *
     * @param key - Unique identifier
     * @returns Current count and reset time, or null if not found
     */
    get(key: string): { count: number; resetTime: number } | null {
      const fullKey = `${prefix}:${key}`;
      const entry = store.get(fullKey);

      if (!entry || Date.now() >= entry.resetTime) {
        return null;
      }

      return { count: entry.count, resetTime: entry.resetTime };
    },
  };
}

/**
 * Get client IP address from Next.js request.
 *
 * @param request - Next.js request object
 * @returns Client IP address
 */
export function getClientIp(request: Request): string {
  // Check various headers in order of preference
  const headers = request.headers;

  // Cloudflare
  const cfConnectingIp = headers.get('cf-connecting-ip');
  if (cfConnectingIp) return cfConnectingIp;

  // Standard proxy headers
  const xForwardedFor = headers.get('x-forwarded-for');
  if (xForwardedFor) {
    // Get the first IP (original client)
    return xForwardedFor.split(',')[0].trim();
  }

  const xRealIp = headers.get('x-real-ip');
  if (xRealIp) return xRealIp;

  // Vercel
  const vercelForwardedFor = headers.get('x-vercel-forwarded-for');
  if (vercelForwardedFor) return vercelForwardedFor;

  // Fallback
  return 'unknown';
}

// Pre-configured limiters for common use cases

/**
 * Rate limiter for login attempts.
 * 5 attempts per IP per 15 minutes.
 */
export const loginRateLimiter = createRateLimiter({
  limit: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  prefix: 'login',
});

/**
 * Rate limiter for registration.
 * 3 registrations per IP per hour.
 */
export const registerRateLimiter = createRateLimiter({
  limit: 3,
  windowMs: 60 * 60 * 1000, // 1 hour
  prefix: 'register',
});

/**
 * Rate limiter for password reset requests.
 * 3 requests per IP per hour.
 */
export const passwordResetRateLimiter = createRateLimiter({
  limit: 3,
  windowMs: 60 * 60 * 1000, // 1 hour
  prefix: 'reset',
});

/**
 * General API rate limiter.
 * 100 requests per IP per minute.
 */
export const apiRateLimiter = createRateLimiter({
  limit: 100,
  windowMs: 60 * 1000, // 1 minute
  prefix: 'api',
});

/**
 * Add rate limit headers to a response.
 *
 * @param headers - Headers object to modify
 * @param result - Rate limit result
 */
export function addRateLimitHeaders(
  headers: Headers,
  result: RateLimitResult
): void {
  headers.set('X-RateLimit-Limit', String(result.limit));
  headers.set('X-RateLimit-Remaining', String(result.remaining));
  headers.set('X-RateLimit-Reset', String(result.reset));
}
