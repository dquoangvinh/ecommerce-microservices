import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

/**
 * Environment validation using t3-env
 *
 * This file validates all environment variables at build time and runtime.
 * Import this in next.config.ts to ensure validation on build.
 *
 * @see https://env.t3.gg/docs/nextjs
 */
export const env = createEnv({
  /**
   * Server-side environment variables schema.
   * These are only available on the server.
   */
  server: {
    // Node environment
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

    // NextAuth Configuration
    AUTH_SECRET: z.string().min(1, 'AUTH_SECRET is required for production').optional(),
    NEXTAUTH_URL: z.string().url().optional(),
    AUTH_TRUST_HOST: z.string().optional(),

    // Internal API URL (for server-side calls)
    INTERNAL_API_URL: z.string().url().optional(),

    // User Service
    USER_SERVICE_API_URL: z.string().url().optional(),
    USER_SERVICE_JWKS_URL: z.string().url().optional(),

    // Keycloak OAuth (Admin SSO)
    KEYCLOAK_URL: z.string().url().optional(),
    KEYCLOAK_REALM: z.string().optional(),
    KEYCLOAK_CLIENT_ID: z.string().optional(),
    KEYCLOAK_CLIENT_SECRET: z.string().optional(),
    AUTH_KEYCLOAK_ID: z.string().optional(),
    AUTH_KEYCLOAK_SECRET: z.string().optional(),
    AUTH_KEYCLOAK_ISSUER: z.string().url().optional(),

    // Email Configuration (Resend)
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().email().optional(),
    INTERNAL_EMAIL_API_KEY: z.string().optional(),

  },

  /**
   * Client-side environment variables schema.
   * These are exposed to the browser (must be prefixed with NEXT_PUBLIC_).
   */
  client: {
    // Application URLs
    NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
    NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:8080'),

    // Analytics
    NEXT_PUBLIC_GA_MEASUREMENT_ID: z.string().optional(),
    NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
    NEXT_PUBLIC_ANALYTICS_ENDPOINT: z.string().url().optional(),

  },

  /**
   * Runtime environment variables.
   * For Next.js >= 13.4.4, we can use experimental__runtimeEnv for client variables.
   */
  runtimeEnv: {
    // Server variables
    NODE_ENV: process.env.NODE_ENV,
    AUTH_SECRET: process.env.AUTH_SECRET,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
    AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST,
    INTERNAL_API_URL: process.env.INTERNAL_API_URL,
    USER_SERVICE_API_URL: process.env.USER_SERVICE_API_URL,
    USER_SERVICE_JWKS_URL: process.env.USER_SERVICE_JWKS_URL,
    KEYCLOAK_URL: process.env.KEYCLOAK_URL,
    KEYCLOAK_REALM: process.env.KEYCLOAK_REALM,
    KEYCLOAK_CLIENT_ID: process.env.KEYCLOAK_CLIENT_ID,
    KEYCLOAK_CLIENT_SECRET: process.env.KEYCLOAK_CLIENT_SECRET,
    AUTH_KEYCLOAK_ID: process.env.AUTH_KEYCLOAK_ID,
    AUTH_KEYCLOAK_SECRET: process.env.AUTH_KEYCLOAK_SECRET,
    AUTH_KEYCLOAK_ISSUER: process.env.AUTH_KEYCLOAK_ISSUER,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    INTERNAL_EMAIL_API_KEY: process.env.INTERNAL_EMAIL_API_KEY,

    // Client variables
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_GA_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_ANALYTICS_ENDPOINT: process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT,
  },

  /**
   * Skip validation in certain environments.
   * Useful for docker builds where env vars are injected at runtime.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,

  /**
   * Allow empty strings for optional env vars.
   */
  emptyStringAsUndefined: true,

  /**
   * Custom error handler for validation errors.
   */
  onValidationError: (issues) => {
    console.error('❌ Invalid environment variables:');
    issues.forEach((issue) => {
      const path = issue.path?.join('.') || 'unknown';
      console.error(`  - ${path}: ${issue.message}`);
    });
    throw new Error('Invalid environment variables. See console for details.');
  },

  /**
   * Called when server variables are accessed on the client.
   */
  onInvalidAccess: (variable) => {
    throw new Error(
      `❌ Attempted to access server-side environment variable "${variable}" on the client. ` +
        'Only NEXT_PUBLIC_* variables are available on the client.'
    );
  },
});

/**
 * Type-safe environment variable access
 */
export type Env = typeof env;

/**
 * Helper to check if we're in production
 * Uses process.env.NODE_ENV directly since it's available on both client and server
 */
export const isProduction = process.env.NODE_ENV === 'production';

/**
 * Helper to check if we're in development
 * Uses process.env.NODE_ENV directly since it's available on both client and server
 */
export const isDevelopment = process.env.NODE_ENV === 'development';

/**
 * Helper to check if we're in test
 * Uses process.env.NODE_ENV directly since it's available on both client and server
 */
export const isTest = process.env.NODE_ENV === 'test';
