import pino, { Logger, LoggerOptions } from 'pino';
import { isProduction, isDevelopment } from '@/env';

/**
 * Log levels following Pino's standard levels
 * @see https://github.com/pinojs/pino/blob/main/docs/api.md#logger-level
 */
export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';

/**
 * Common context fields for logging
 */
export interface LogContext {
  /** Module or component name */
  module?: string;
  /** Request/correlation ID for tracing */
  requestId?: string;
  /** User ID if authenticated */
  userId?: string;
  /** Session ID */
  sessionId?: string;
  /** Additional custom fields */
  [key: string]: unknown;
}

/**
 * Determine log level based on environment
 */
function getLogLevel(): LogLevel {
  if (process.env.LOG_LEVEL) {
    return process.env.LOG_LEVEL as LogLevel;
  }
  if (isProduction) return 'info';
  if (isDevelopment) return 'debug';
  return 'info';
}

/**
 * Create base logger options
 */
function createLoggerOptions(): LoggerOptions {
  const baseOptions: LoggerOptions = {
    level: getLogLevel(),
    // Add timestamp and service name to all logs
    base: {
      service: 'web-app',
      env: process.env.NODE_ENV || 'development',
    },
    // Format timestamp as ISO string
    timestamp: pino.stdTimeFunctions.isoTime,
    // Redact sensitive fields
    redact: {
      paths: [
        'password',
        'token',
        'accessToken',
        'refreshToken',
        'secret',
        'authorization',
        'cookie',
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ],
      censor: '[REDACTED]',
    },
  };

  // Use pretty print in development (server-side only)
  if (isDevelopment && typeof window === 'undefined') {
    return {
      ...baseOptions,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname,service,env',
          messageFormat: '{module} - {msg}',
        },
      },
    };
  }

  // JSON output for production
  return baseOptions;
}

/**
 * Create a no-op logger for client-side
 * Pino doesn't work in browser, so we provide a fallback
 */
function createClientLogger(): Logger {
  const noop = () => {};
  const noopLogger = {
    fatal: noop,
    error: noop,
    warn: noop,
    info: noop,
    debug: noop,
    trace: noop,
    child: () => noopLogger,
    level: 'silent',
  } as unknown as Logger;
  return noopLogger;
}

/**
 * Main logger instance
 *
 * In production, outputs JSON for easy parsing by log aggregators.
 * In development, outputs colorized human-readable format.
 *
 * @example
 * ```ts
 * import { logger } from '@/lib/logger';
 *
 * // Simple log
 * logger.info('Server started');
 *
 * // With context
 * logger.info({ userId: '123', action: 'login' }, 'User logged in');
 *
 * // Error with stack trace
 * logger.error({ err: error }, 'Failed to process request');
 * ```
 */
export const logger: Logger =
  typeof window === 'undefined'
    ? pino(createLoggerOptions())
    : createClientLogger();

/**
 * Create a child logger with module context
 *
 * Use this to create a logger for a specific module/component.
 * The module name will appear in all log lines.
 *
 * @example
 * ```ts
 * import { createLogger } from '@/lib/logger';
 *
 * const log = createLogger('auth');
 * log.info('User authenticated');
 * // Output: {"level":30,"time":"...","module":"auth","msg":"User authenticated"}
 * ```
 */
export function createLogger(module: string, context?: LogContext): Logger {
  return logger.child({ module, ...context });
}

/**
 * Create a request-scoped logger
 *
 * Use this in API routes or server components to include request context.
 *
 * @example
 * ```ts
 * import { createRequestLogger } from '@/lib/logger';
 *
 * export async function GET(request: Request) {
 *   const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
 *   const log = createRequestLogger('api', requestId);
 *
 *   log.info('Processing request');
 *   // Output includes requestId for tracing
 * }
 * ```
 */
export function createRequestLogger(
  module: string,
  requestId: string,
  context?: LogContext
): Logger {
  return logger.child({
    module,
    requestId,
    ...context,
  });
}

/**
 * Log HTTP request/response (for middleware or API routes)
 *
 * @example
 * ```ts
 * import { logRequest } from '@/lib/logger';
 *
 * // In middleware or API route
 * logRequest({
 *   method: 'GET',
 *   url: '/api/products',
 *   status: 200,
 *   duration: 45,
 *   userAgent: 'Mozilla/5.0...',
 * });
 * ```
 */
export function logRequest(data: {
  method: string;
  url: string;
  status?: number;
  duration?: number;
  userAgent?: string;
  ip?: string;
  userId?: string;
  requestId?: string;
  error?: Error;
}): void {
  const log = logger.child({ module: 'http' });

  const logData = {
    method: data.method,
    url: data.url,
    status: data.status,
    duration: data.duration ? `${data.duration}ms` : undefined,
    userAgent: data.userAgent,
    ip: data.ip,
    userId: data.userId,
    requestId: data.requestId,
  };

  if (data.error) {
    log.error({ ...logData, err: data.error }, 'Request failed');
  } else if (data.status && data.status >= 400) {
    log.warn(logData, 'Request completed with error');
  } else {
    log.info(logData, 'Request completed');
  }
}

/**
 * Log application events (startup, shutdown, etc.)
 */
export function logAppEvent(
  event: 'startup' | 'shutdown' | 'ready' | 'error',
  message: string,
  data?: Record<string, unknown>
): void {
  const log = logger.child({ module: 'app', event });

  switch (event) {
    case 'startup':
    case 'ready':
      log.info(data, message);
      break;
    case 'shutdown':
      log.warn(data, message);
      break;
    case 'error':
      log.error(data, message);
      break;
  }
}

export default logger;
