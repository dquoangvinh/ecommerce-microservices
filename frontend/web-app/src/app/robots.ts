import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo/metadata';

/**
 * Robots.txt generator for Next.js
 *
 * Defines rules for search engine crawlers:
 * - Allow public pages
 * - Disallow private pages (checkout, orders, profile, admin)
 * - Point to sitemap
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          // Private user pages
          '/checkout',
          '/checkout/',
          '/orders',
          '/orders/',
          '/profile',
          '/profile/',
          '/cart',
          '/cart/',

          // Admin area
          '/admin',
          '/admin/',
          // Auth pages (no need to index)
          '/forgot-password',
          '/reset-password',

          // API routes
          '/api/',

          // Unauthorized page
          '/unauthorized',
        ],
      },
      {
        // Block aggressive crawlers
        userAgent: 'GPTBot',
        disallow: '/',
      },
      {
        userAgent: 'ChatGPT-User',
        disallow: '/',
      },
      {
        userAgent: 'CCBot',
        disallow: '/',
      },
      {
        userAgent: 'anthropic-ai',
        disallow: '/',
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
