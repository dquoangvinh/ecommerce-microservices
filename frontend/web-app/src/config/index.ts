import { env, isProduction, isDevelopment } from '@/env';

/**
 * Client-safe application configuration
 *
 * This config only uses NEXT_PUBLIC_* environment variables
 * and can be safely imported anywhere (client or server).
 *
 * For server-only config, import from '@/config/server' instead.
 *
 * @see src/env.ts
 */
export const config = {
  // Environment (using process.env.NODE_ENV which is available on both client and server)
  env: {
    isProduction,
    isDevelopment,
    nodeEnv: process.env.NODE_ENV as 'development' | 'test' | 'production',
  },

  // API Gateway URL (public)
  apiBaseUrl: env.NEXT_PUBLIC_API_URL,

  // App URL (public)
  appUrl: env.NEXT_PUBLIC_APP_URL,

  // Service endpoints (via API Gateway)
  endpoints: {
    users: '/api/v1/users',
    products: '/api/v1/products',
    categories: '/api/v1/categories',
    reviews: '/api/v1/reviews',
    cart: '/api/v1/cart',
    orders: '/api/v1/orders',
    payments: '/api/v1/payments',
    adminOrders: '/api/v1/admin/orders',
    adminUsers: '/api/v1/admin/users',
    adminPayments: '/api/v1/admin/payments',
    adminProducts: '/api/v1/admin/products',
    adminReviews: '/api/v1/admin/reviews',
    inventory: '/api/v1/inventory',
  },

  // App settings
  app: {
    name: 'E-Commerce',
    description: 'Modern E-Commerce Platform',
    defaultPageSize: 20,
    maxCartItems: 99,
  },

  // Currency settings
  currency: {
    /** Product prices are stored in VND — no conversion needed */
    code: 'VND' as const,
    locale: 'vi-VN' as const,
  },

  // Image settings
  images: {
    placeholder: '/images/placeholder.svg',
    productFallback: '/images/product-fallback.png',
    avatarFallback: '/images/avatar-fallback.png',
  },

  // Analytics (all public)
  analytics: {
    gaId: env.NEXT_PUBLIC_GA_ID,
    posthogKey: env.NEXT_PUBLIC_POSTHOG_KEY,
    analyticsEndpoint: env.NEXT_PUBLIC_ANALYTICS_ENDPOINT,
  },

  // Feature flags (based on public env vars)
  features: {
    analyticsEnabled: !!env.NEXT_PUBLIC_GA_ID || !!env.NEXT_PUBLIC_POSTHOG_KEY,
  },
} as const;

export type Config = typeof config;
