'use client';

import { Fragment } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

/**
 * Route segment → translation key mapping.
 * All keys reference `admin.sidebar.*` translations.
 */
const segmentKey: Record<string, string> = {
  dashboard: 'dashboard',
  orders: 'orders',
  payments: 'payments',
  products: 'products',
  categories: 'categories',
  inventory: 'inventory',
  customers: 'customers',
  reviews: 'reviews',
  notifications: 'notifications',
  security: 'security',
  settings: 'settings',
  analytics: 'analytics',
  returns: 'returns',
  cancellations: 'cancellations',
  new: 'new',
  zones: 'zones',
  rates: 'rates',
  tracking: 'tracking',
};

export function AdminBreadcrumb() {
  const pathname = usePathname();
  const t = useTranslations('admin.sidebar');

  // /admin/products/new → ['products', 'new']
  const segments = pathname.split('/').filter(Boolean).slice(1);

  if (segments.length === 0) return null;

  const getLabel = (segment: string): string => {
    if (segmentKey[segment]) return t(segmentKey[segment]);
    // UUID-like (e.g. order detail)
    if (/^[0-9a-f-]{8,}$/i.test(segment)) return `#${segment.slice(0, 8)}`;
    // Numeric ID
    if (/^\d+$/.test(segment)) return `#${segment}`;
    return segment;
  };

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {segments.map((segment, index) => {
          const isLast = index === segments.length - 1;
          const href = '/admin/' + segments.slice(0, index + 1).join('/');
          const label = getLabel(segment);

          return (
            <Fragment key={href}>
              {index > 0 && (
                <BreadcrumbSeparator className="hidden md:block" />
              )}
              <BreadcrumbItem className={isLast ? undefined : 'hidden md:block'}>
                {isLast ? (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink href={href}>{label}</BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
