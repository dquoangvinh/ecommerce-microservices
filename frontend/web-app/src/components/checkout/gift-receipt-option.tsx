'use client';

import { Receipt, EyeOff, Info } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface GiftReceiptOptionProps {
  /** Whether hide price is selected */
  checked: boolean;
  /** Callback when selection changes */
  onCheckedChange: (checked: boolean) => void;
  /** Whether the option is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Show explanation text below */
  showExplanation?: boolean;
  /** Custom explanation text */
  explanationText?: string;
}

/**
 * GiftReceiptOption Component
 * Checkbox to hide prices on the receipt/packing slip
 */
export function GiftReceiptOption({
  checked,
  onCheckedChange,
  disabled = false,
  className,
  showExplanation = true,
  explanationText,
}: GiftReceiptOptionProps) {
  const defaultExplanation =
    'Hoa don se khong hien thi gia san pham, chi co ten va so luong. Phu hop khi gui qua tang.';

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center gap-3">
        <Checkbox
          id="hide-price"
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
        />
        <label
          htmlFor="hide-price"
          className="text-sm font-medium flex items-center gap-2 cursor-pointer"
        >
          <span>An gia tren hoa don</span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="text-xs">
                  {explanationText || defaultExplanation}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </label>
      </div>

      {showExplanation && (
        <p className="text-xs text-muted-foreground ml-7">
          {explanationText || defaultExplanation}
        </p>
      )}
    </div>
  );
}

/**
 * Receipt preview showing how it will look with/without prices
 */
export function GiftReceiptPreview({
  hidePrice,
  items,
  className,
}: {
  hidePrice: boolean;
  items: Array<{ name: string; quantity: number; price: number }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border bg-background p-4 font-mono text-xs',
        className
      )}
    >
      {/* Receipt header */}
      <div className="text-center mb-4 pb-2 border-b border-dashed">
        <p className="font-bold">PHIEU GIAO HANG</p>
        <p className="text-muted-foreground">---</p>
      </div>

      {/* Items */}
      <div className="space-y-2 mb-4">
        {items.map((item, index) => (
          <div key={index} className="flex justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="truncate">{item.name}</p>
              <p className="text-muted-foreground">SL: {item.quantity}</p>
            </div>
            {hidePrice ? (
              <span className="text-muted-foreground flex items-center gap-1">
                <EyeOff className="h-3 w-3" />
                --
              </span>
            ) : (
              <span>
                {new Intl.NumberFormat('vi-VN').format(item.price * item.quantity)}d
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="pt-2 border-t border-dashed">
        <div className="flex justify-between font-bold">
          <span>Tong cong:</span>
          {hidePrice ? (
            <span className="text-muted-foreground flex items-center gap-1">
              <EyeOff className="h-3 w-3" />
              An
            </span>
          ) : (
            <span>
              {new Intl.NumberFormat('vi-VN').format(
                items.reduce((sum, item) => sum + item.price * item.quantity, 0)
              )}d
            </span>
          )}
        </div>
      </div>

      {/* Status indicator */}
      <div className="mt-4 pt-2 border-t border-dashed text-center">
        {hidePrice ? (
          <div className="flex items-center justify-center gap-1 text-green-600 dark:text-green-500">
            <EyeOff className="h-3.5 w-3.5" />
            <span>Gia da duoc an</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1 text-muted-foreground">
            <Receipt className="h-3.5 w-3.5" />
            <span>Hoa don day du</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Compact indicator showing hide price status
 */
export function HidePriceBadge({
  hidePrice,
  className,
}: {
  hidePrice: boolean;
  className?: string;
}) {
  if (!hidePrice) return null;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs',
        'bg-muted text-muted-foreground',
        className
      )}
    >
      <EyeOff className="h-3 w-3" />
      An gia
    </span>
  );
}
