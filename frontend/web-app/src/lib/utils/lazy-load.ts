'use client';

import dynamic from 'next/dynamic';
import { ComponentType, ReactNode } from 'react';

/**
 * Create a dynamically imported component with loading state
 * Use this for heavy components that shouldn't be included in the initial bundle
 *
 * @example
 * const HeavyChart = lazyLoad(() => import('@/components/chart'), {
 *   loading: () => <Skeleton className="h-64" />
 * });
 */
export function lazyLoad<T extends ComponentType<object>>(
  importFn: () => Promise<{ default: T }>,
  options?: {
    loading?: () => ReactNode;
    ssr?: boolean;
  }
) {
  return dynamic(importFn, {
    loading: options?.loading,
    ssr: options?.ssr ?? true,
  });
}

/**
 * Create a client-only dynamically imported component
 * Use this for components that use browser APIs (window, document, etc.)
 *
 * NOTE: This function must be called in a client component file
 * (one with 'use client' directive)
 *
 * @example
 * 'use client';
 * const MapComponent = clientOnly(() => import('@/components/map'));
 */
export function clientOnly<T extends ComponentType<object>>(
  importFn: () => Promise<{ default: T }>,
  loadingComponent?: () => ReactNode
) {
  return dynamic(importFn, {
    loading: loadingComponent,
    ssr: false,
  });
}

/**
 * Pre-defined lazy loaders for common heavy components
 * Import these directly instead of creating new dynamic imports
 */

// Example: Heavy chart library
// export const LazyLineChart = clientOnly(
//   () => import('@/components/charts/line-chart'),
//   () => <div className="h-64 animate-pulse bg-muted rounded-lg" />
// );

// Example: Rich text editor
// export const LazyRichTextEditor = clientOnly(
//   () => import('@/components/editor/rich-text'),
//   () => <div className="min-h-[200px] animate-pulse bg-muted rounded-lg" />
// );
