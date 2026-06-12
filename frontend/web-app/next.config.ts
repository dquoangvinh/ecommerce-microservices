import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Import env to validate environment variables at build time
// This ensures all required env vars are set before build completes
import './src/env';

// Create next-intl plugin
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // Enable React strict mode for better development experience
  reactStrictMode: true,

  // Move dev indicator to bottom-right (default bottom-left overlaps sidebar)
  devIndicators: {
    position: 'bottom-right',
  },

  // Output standalone for Docker deployment
  output: 'standalone',

  // Transpile t3-env packages for standalone output
  transpilePackages: ['@t3-oss/env-nextjs', '@t3-oss/env-core'],

  // External packages for server components (pino logger)
  serverExternalPackages: ['pino', 'pino-pretty'],

  // Skip TypeScript errors during build (run separately in CI)
  typescript: {
    ignoreBuildErrors: true,
  },

  // Image optimization configuration
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8080',
        pathname: '/api/**',
      },
      {
        protocol: 'https',
        hostname: '**.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
      },
      {
        // LocalStack S3 for local development
        protocol: 'http',
        hostname: 's3.localhost.localstack.cloud',
        port: '4566',
        pathname: '/ecommerce-public/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
      },
      {
        protocol: 'https',
        hostname: 'salt.tikicdn.com',
      },
      {
        // VietQR QR code images for bank transfer payments
        protocol: 'https',
        hostname: 'img.vietqr.io',
        pathname: '/image/**',
      },
    ],
    // Modern image formats for better compression (avif ~50% smaller than webp)
    formats: ['image/avif', 'image/webp'],
    // Device sizes for responsive images (matches common breakpoints)
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    // Image sizes for srcset generation
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Allowed quality values (Next.js 16 requires explicit allowlist).
    // 60 = thumbnails / deal rails, 75 = default, 80 = hero banners.
    qualities: [60, 75, 80],
    // Cache optimized images for 30 days
    minimumCacheTTL: 2592000,
  },

  // Environment variables available on client
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },

  // Experimental features
  // React 19.2 View Transitions for smooth page navigation animations
  viewTransition: true,

  // Next.js 16 cache components — enables "use cache" directive
  cacheComponents: true,

  // Custom cache profiles for different data types
  cacheLife: {
    product: {
      stale: 300,       // 5 minutes
      revalidate: 60,   // 1 minute
      expire: 3600,     // 1 hour
    },
    category: {
      stale: 3600,      // 1 hour
      revalidate: 900,  // 15 minutes
      expire: 86400,    // 1 day
    },
  },

  experimental: {
    // Enable server actions
    serverActions: {
      bodySizeLimit: '2mb',
    },
    // Optimize package imports for better tree shaking
    // This loads only the modules you actually use from these packages
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-icons',
      'date-fns',
      '@tanstack/react-query',
      'recharts',
      'embla-carousel-react',
      'sonner',
      'zod',
      'react-hook-form',
    ],
    // NOTE: testProxy disabled — causes fetch 400 errors in dev mode
    // @see https://github.com/vercel/next.js/issues/82913
    // Re-enable only when running Playwright E2E tests with MSW
    // testProxy: true,
  },

  // Headers for security
  async headers() {
    // Content Security Policy
    // NOTE: For development, we use looser CSP. Tighten in production.
    const isDev = process.env.NODE_ENV === 'development';
    const cspDirectives = [
      "default-src 'self'",
      // Scripts: allow self, inline (needed for Next.js), eval in dev, and reCAPTCHA
      isDev
        ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.gstatic.com https://www.google.com"
        : "script-src 'self' 'unsafe-inline' https://www.gstatic.com https://www.google.com",
      // Styles: allow self and inline (needed for styled-components/tailwind)
      "style-src 'self' 'unsafe-inline'",
      // Images: allow self, data URIs, and common CDNs
      `img-src 'self' data: blob: https://*.cloudinary.com https://*.amazonaws.com https://salt.tikicdn.com https://img.vietqr.io${isDev ? ' http://s3.localhost.localstack.cloud:4566' : ''}`,
      // Fonts: allow self and data URIs
      "font-src 'self' data:",
      // Connect: allow self, API gateway, Firebase, and analytics
      // Firebase URLs needed for phone auth: identitytoolkit, securetoken
      // Firebase emulator URL for testing: 127.0.0.1:9099
      `connect-src 'self' ${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'} https://*.googleapis.com https://*.firebaseapp.com https://www.google.com https://www.recaptcha.net http://127.0.0.1:9099`,
      // Frames: allow Google reCAPTCHA (for phone auth)
      "frame-src 'self' https://www.google.com https://www.recaptcha.net",
      // Frame ancestors: deny embedding
      "frame-ancestors 'none'",
      // Form actions: allow self only
      "form-action 'self'",
      // Base URI: restrict to self
      "base-uri 'self'",
      // Object sources: none (no plugins)
      "object-src 'none'",
      // Upgrade insecure requests: only when the site is actually served over
      // HTTPS. Gated by the same ENABLE_HSTS flag because both directives
      // become footguns on plain-HTTP localhost — they force browsers to
      // upgrade to https:// and then the connection fails.
      ...(process.env.ENABLE_HSTS === 'true' ? ['upgrade-insecure-requests'] : []),
    ];

    return [
      {
        source: '/:path*',
        headers: [
          // Prevent clickjacking
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          // Prevent MIME type sniffing
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          // Control referrer information
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // XSS Protection (legacy browsers)
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          // Permissions Policy (restrict browser features)
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
          // Content Security Policy
          {
            key: 'Content-Security-Policy',
            value: cspDirectives.join('; '),
          },
        ],
      },
      // HSTS: only when served over HTTPS with a real domain. Gated by an
      // explicit env flag so that Docker-on-localhost (which uses http://) does
      // NOT poison browsers — sending HSTS on localhost makes Chrome/Edge
      // force HTTPS for a year and the site becomes unreachable until the
      // user clears `chrome://net-internals/#hsts`.
      ...(process.env.ENABLE_HSTS === 'true'
        ? [
            {
              source: '/:path*',
              headers: [
                {
                  key: 'Strict-Transport-Security',
                  value: 'max-age=31536000; includeSubDomains; preload',
                },
              ],
            },
          ]
        : []),
    ];
  },

  // Rewrites for API proxy (BFF pattern). Runs server-side, so the destination
  // must be reachable from inside the Next.js container in Docker.
  // - INTERNAL_API_URL (e.g. http://api-gateway:8080) — Docker network hostname.
  // - NEXT_PUBLIC_API_URL (e.g. http://localhost:8080) — browser-facing host port.
  // Never use a *_PUBLIC_* URL here: inside a container, `localhost` resolves
  // to the container itself, causing ECONNREFUSED.
  async rewrites() {
    const internalUrl =
      process.env.INTERNAL_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:8080';
    return [
      {
        source: '/api/v1/:path*',
        destination: `${internalUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
