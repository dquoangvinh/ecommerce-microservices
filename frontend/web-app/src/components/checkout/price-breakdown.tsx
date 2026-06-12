'use client';

import { HelpCircle } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn, formatCurrency } from '@/lib/utils';

export interface PriceBreakdownItem {
  label: string;
  value: number;
  tooltip?: string;
  /** If true, value is shown as negative (discount) */
  isDiscount?: boolean;
  /** If true, value is shown as free */
  isFree?: boolean;
  /** Additional description below label */
  description?: string;
  /** Custom className for the row */
  className?: string;
}

export interface PriceBreakdownProps {
  /** Subtotal before any discounts */
  subtotal: number;
  /** Discount amount (positive number) */
  discount?: number;
  /** Discount tooltip/explanation */
  discountTooltip?: string;
  /** Tax amount */
  tax: number;
  /** Tax rate percentage for tooltip */
  taxRate?: number;
  /** Final total */
  total: number;
  /** Currency code */
  currency?: 'VND' | 'USD';
  /** Additional custom rows */
  additionalRows?: PriceBreakdownItem[];
  /** Additional CSS classes */
  className?: string;
  /** Show total separator */
  showTotalSeparator?: boolean;
}

/**
 * Price breakdown component with tooltips explaining each fee
 * Supports VND and USD currencies with proper formatting
 */
export function PriceBreakdown({
  subtotal,
  discount = 0,
  discountTooltip = 'Giam gia tu ma khuyen mai',
  tax,
  taxRate = 8,
  total,
  currency = 'VND',
  additionalRows = [],
  className,
  showTotalSeparator = true,
}: PriceBreakdownProps) {
  const formatPrice = (amount: number) => {
    if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(amount);
    }
    return formatCurrency(amount, 'VND', 'vi-VN');
  };

  const renderTooltip = (content: string) => (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center justify-center ml-1 text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Xem chi tiet"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[200px] text-xs">
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  return (
    <div className={cn('space-y-2', className)}>
      {/* Subtotal */}
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Tam tinh</span>
        <span>{formatPrice(subtotal)}</span>
      </div>

      {/* Discount */}
      {discount > 0 && (
        <div className="flex justify-between text-sm">
          <span className="text-green-600 dark:text-green-400 flex items-center">
            Giam gia
            {discountTooltip && renderTooltip(discountTooltip)}
          </span>
          <span className="text-green-600 dark:text-green-400">
            -{formatPrice(discount)}
          </span>
        </div>
      )}

      {/* Tax */}
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground flex items-center">
          Thue
          {renderTooltip(`${taxRate}% VAT theo quy dinh phap luat Viet Nam`)}
        </span>
        <span>{formatPrice(tax)}</span>
      </div>

      {/* Additional custom rows */}
      {additionalRows.map((row, index) => (
        <div
          key={index}
          className={cn(
            'flex justify-between text-sm',
            row.isDiscount && 'text-green-600 dark:text-green-400',
            row.className
          )}
        >
          <div className={cn(!row.isDiscount && 'text-muted-foreground', 'flex items-center')}>
            <span>{row.label}</span>
            {row.tooltip && renderTooltip(row.tooltip)}
            {row.description && (
              <span className="block text-xs ml-1">({row.description})</span>
            )}
          </div>
          <span>
            {row.isFree ? (
              <span className="text-green-600 dark:text-green-400">Mien phi</span>
            ) : row.isDiscount ? (
              `-${formatPrice(row.value)}`
            ) : (
              formatPrice(row.value)
            )}
          </span>
        </div>
      ))}

      {/* Total Separator */}
      {showTotalSeparator && <hr className="border-border my-2" />}

      {/* Total */}
      <div className="flex justify-between text-lg font-bold">
        <span>Tong cong</span>
        <span>{formatPrice(total)}</span>
      </div>
    </div>
  );
}

/**
 * Compact price breakdown for small spaces
 */
export function PriceBreakdownCompact({
  subtotal,
  discount = 0,
  tax,
  total,
  currency = 'VND',
  className,
}: Pick<PriceBreakdownProps, 'subtotal' | 'discount' | 'tax' | 'total' | 'currency' | 'className'>) {
  const formatPrice = (amount: number) => {
    if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(amount);
    }
    return formatCurrency(amount, 'VND', 'vi-VN');
  };

  return (
    <div className={cn('space-y-1 text-sm', className)}>
      <div className="flex justify-between">
        <span className="text-muted-foreground">Tam tinh:</span>
        <span>{formatPrice(subtotal)}</span>
      </div>
      {discount > 0 && (
        <div className="flex justify-between text-green-600 dark:text-green-400">
          <span>Giam gia:</span>
          <span>-{formatPrice(discount)}</span>
        </div>
      )}
      <div className="flex justify-between">
        <span className="text-muted-foreground">Thue:</span>
        <span>{formatPrice(tax)}</span>
      </div>
      <hr className="border-border my-1" />
      <div className="flex justify-between font-semibold">
        <span>Tong:</span>
        <span>{formatPrice(total)}</span>
      </div>
    </div>
  );
}
