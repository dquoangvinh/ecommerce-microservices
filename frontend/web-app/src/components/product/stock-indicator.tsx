'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle, Check, XCircle, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StockIndicatorVariant = 'inline' | 'badge' | 'detailed';

export interface StockIndicatorProps {
  /** Number of available items */
  available: number;
  /** Component variant */
  variant?: StockIndicatorVariant;
  /** Additional CSS classes */
  className?: string;
  /** Show icon */
  showIcon?: boolean;
}

/**
 * Thresholds following Vietnamese e-commerce patterns (Shopee, Tiki, Lazada):
 * - 0: Het hang (red)
 * - 1-5: Chi con X san pham (orange)
 * - 6-20: Sap het hang (yellow)
 * - 21+: Con hang (green, or hidden)
 */
function getStockLevel(available: number) {
  if (available <= 0) return 'out' as const;
  if (available <= 5) return 'critical' as const;
  if (available <= 20) return 'low' as const;
  return 'normal' as const;
}

const levelStyles = {
  out: {
    text: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-100 dark:bg-red-900/30',
    border: 'border-red-200 dark:border-red-800',
    icon: XCircle,
  },
  critical: {
    text: 'text-orange-600 dark:text-orange-400',
    bg: 'bg-orange-100 dark:bg-orange-900/30',
    border: 'border-orange-200 dark:border-orange-800',
    icon: AlertTriangle,
  },
  low: {
    text: 'text-yellow-600 dark:text-yellow-400',
    bg: 'bg-yellow-100 dark:bg-yellow-900/30',
    border: 'border-yellow-200 dark:border-yellow-800',
    icon: Package,
  },
  normal: {
    text: 'text-green-600 dark:text-green-400',
    bg: 'bg-green-100 dark:bg-green-900/30',
    border: 'border-green-200 dark:border-green-800',
    icon: Check,
  },
};

export function StockIndicator({
  available,
  variant = 'inline',
  className,
  showIcon = true,
}: StockIndicatorProps) {
  const t = useTranslations('product');
  const level = getStockLevel(available);
  const styles = levelStyles[level];
  const Icon = styles.icon;

  function getLabel() {
    switch (level) {
      case 'out':
        return t('outOfStock');
      case 'critical':
        return t('onlyLeft', { count: available });
      case 'low':
        return t('lowStock');
      case 'normal':
        return t('inStock');
    }
  }

  if (variant === 'badge') {
    // Don't show badge for normal stock
    if (level === 'normal') return null;

    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium',
          styles.bg,
          styles.text,
          className
        )}
      >
        {showIcon && <Icon className="h-3 w-3" />}
        {getLabel()}
      </span>
    );
  }

  if (variant === 'detailed') {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-md border px-3 py-2 text-sm',
          styles.border,
          styles.bg,
          className
        )}
      >
        {showIcon && <Icon className={cn('h-4 w-4 shrink-0', styles.text)} />}
        <span className={cn('font-medium', styles.text)}>
          {level === 'critical' || level === 'low'
            ? t('stockAvailable', { count: available })
            : getLabel()}
        </span>
      </div>
    );
  }

  // inline variant
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs', styles.text, className)}>
      {showIcon && <Icon className="h-3 w-3" />}
      {getLabel()}
    </span>
  );
}
