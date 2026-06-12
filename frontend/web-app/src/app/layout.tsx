import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import './globals.css';
import { Providers } from '@/components/providers';
import { WebVitals, GoogleAnalytics } from '@/components/analytics';
import {
  generateOrganizationSchema,
  generateWebsiteSchema,
  JsonLd,
  combineSchemas,
} from '@/lib/seo/json-ld';
import { SITE_URL } from '@/lib/seo/metadata';
import { SkipLink } from '@/components/accessibility/skip-link';
import { RouteAnnouncer } from '@/components/accessibility/route-announcer';
import { LiveRegionProvider } from '@/components/accessibility/live-region';
import { OfflineIndicator } from '@/components/offline';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'TechHub - Công nghệ cho mọi nhà',
    template: '%s | TechHub',
  },
  description:
    'TechHub - Cửa hàng công nghệ hàng đầu Việt Nam. Điện thoại, laptop, phụ kiện chính hãng. Giao hàng nhanh, bảo hành 24 tháng, đổi trả 30 ngày.',
  keywords: [
    'TechHub',
    'điện thoại',
    'smartphone',
    'laptop',
    'tai nghe',
    'smartwatch',
    'phụ kiện công nghệ',
    'công nghệ chính hãng',
    'mua điện thoại online',
  ],
  authors: [{ name: 'TechHub Team' }],
  creator: 'TechHub',
  publisher: 'TechHub',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'TechHub',
    title: 'TechHub - Công nghệ cho mọi nhà',
    description:
      'Cửa hàng công nghệ hàng đầu Việt Nam. Điện thoại, laptop, phụ kiện chính hãng với giá tốt nhất.',
    url: SITE_URL,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'TechHub - Công nghệ cho mọi nhà',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TechHub - Công nghệ cho mọi nhà',
    description: 'Cửa hàng công nghệ hàng đầu Việt Nam. Điện thoại, laptop, phụ kiện chính hãng.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: SITE_URL,
  },
  verification: {
    // Add verification codes when available
    // google: 'google-site-verification-code',
    // yandex: 'yandex-verification-code',
  },
  category: 'e-commerce',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Generate global JSON-LD schemas
  const organizationSchema = generateOrganizationSchema();
  const websiteSchema = generateWebsiteSchema();
  const globalSchemas = combineSchemas(organizationSchema, websiteSchema);

  // Get translations for client components
  const messages = await getMessages();

  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        {/* Global JSON-LD Structured Data */}
        <JsonLd data={globalSchemas} />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        {/* Google Analytics 4 - Only loads in production with valid GA_MEASUREMENT_ID */}
        <GoogleAnalytics />

        <NextIntlClientProvider messages={messages}>
          <Providers>
            <LiveRegionProvider>
              {/* Skip to main content link - WCAG 2.4.1 */}
              <SkipLink />

              {/*
                Route change announcer for screen readers - WCAG 4.1.3.
                Wrapped in Suspense because `usePathname()` is considered
                "uncached data" by Next.js 16 cache-components feature.
              */}
              <Suspense fallback={null}>
                <RouteAnnouncer />
              </Suspense>

              {/* Core Web Vitals monitoring - renders null */}
              <WebVitals />

              {/*
                Route groups handle their own layouts:
                - (shop): Header + Footer for public pages
                - (admin): AdminSidebar + AdminHeader
                - (auth): Minimal layout for login/register
                - (staff): Minimal layout for staff portal
              */}
              {children}

              {/* Offline indicator - shows when user loses connection */}
              <OfflineIndicator position="bottom" showSlowConnection />
            </LiveRegionProvider>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
