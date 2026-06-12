import { env } from '@/env';

/**
 * Server-only configuration
 *
 * IMPORTANT: Import this only in server components, API routes, or server actions.
 * Importing on the client will throw an error.
 *
 * @example
 * ```ts
 * // In API route or server component
 * import { serverConfig } from '@/config/server';
 *
 * const apiUrl = serverConfig.userService.apiUrl;
 * ```
 */
export const serverConfig = {
  // Internal API URL for server-to-server calls
  internalApiUrl: env.INTERNAL_API_URL ?? env.NEXT_PUBLIC_API_URL,

  // Auth configuration (Keycloak)
  auth: {
    keycloakUrl: env.KEYCLOAK_URL ?? 'http://localhost:8180',
    realm: env.KEYCLOAK_REALM ?? 'ecommerce',
    clientId: env.KEYCLOAK_CLIENT_ID ?? 'web-app',
    clientSecret: env.KEYCLOAK_CLIENT_SECRET,
  },

  // User Service
  userService: {
    apiUrl: env.USER_SERVICE_API_URL,
    jwksUrl: env.USER_SERVICE_JWKS_URL,
  },

  // Email configuration
  email: {
    from: env.EMAIL_FROM,
    resendApiKey: env.RESEND_API_KEY,
    internalApiKey: env.INTERNAL_EMAIL_API_KEY,
  },

} as const;

export type ServerConfig = typeof serverConfig;
