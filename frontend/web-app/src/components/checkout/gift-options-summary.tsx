'use client';

import { Gift, Package, MessageSquare, EyeOff, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn, formatCurrency, badgeClasses } from '@/lib/utils';
import type { GiftOptionsData } from './gift-options';
import type { GiftWrapStyle } from './gift-wrap-option';

export interface GiftOptionsSummaryProps {
  /** Gift options data */
  giftOptions: GiftOptionsData;
  /** Gift wrap style details (for display) */
  giftWrapStyle?: GiftWrapStyle;
  /** Callback when user wants to edit gift options */
  onEdit?: () => void;
  /** Whether to show edit button */
  showEditButton?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Compact mode for smaller spaces */
  compact?: boolean;
}

/**
 * GiftOptionsSummary Component
 * Displays a summary of selected gift options in order review
 */
export function GiftOptionsSummary({
  giftOptions,
  giftWrapStyle,
  onEdit,
  showEditButton = true,
  className,
  compact = false,
}: GiftOptionsSummaryProps) {
  // Don't render if not a gift
  if (!giftOptions.isGift) {
    return null;
  }

  const hasGiftWrap = giftOptions.hasGiftWrap && giftOptions.giftWrapPrice > 0;
  const hasMessage = giftOptions.giftMessage.trim().length > 0;
  const hasHidePrice = giftOptions.hidePrice;

  // Nothing to show
  if (!hasGiftWrap && !hasMessage && !hasHidePrice) {
    return null;
  }

  if (compact) {
    return (
      <div className={cn('flex items-center gap-2 flex-wrap', className)}>
        <span className={cn(badgeClasses("secondary"), "text-xs")}>
          <Gift className="h-3 w-3 mr-1" />
          Qua tang
        </span>

        {hasGiftWrap && (
          <span className={cn(badgeClasses("outline"), "text-xs")}>
            <Package className="h-3 w-3 mr-1" />
            Goi qua (+{formatCurrency(giftOptions.giftWrapPrice)})
          </span>
        )}

        {hasMessage && (
          <span className={cn(badgeClasses("outline"), "text-xs")}>
            <MessageSquare className="h-3 w-3 mr-1" />
            Co loi nhan
          </span>
        )}

        {hasHidePrice && (
          <span className={cn(badgeClasses("outline"), "text-xs")}>
            <EyeOff className="h-3 w-3 mr-1" />
            An gia
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-lg border bg-gradient-to-r from-rose-50/50 to-amber-50/50',
        'dark:from-rose-950/20 dark:to-amber-950/20',
        'border-rose-200/50 dark:border-rose-800/50',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3 pb-2">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-primary" />
          <h4 className="font-medium">Tuy chon qua tang</h4>
        </div>
        {showEditButton && onEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={onEdit}
          >
            Chinh sua
            <ChevronRight className="h-3 w-3 ml-1" />
          </Button>
        )}
      </div>

      <div className="px-3 pb-3 space-y-2">
        {/* Gift wrap */}
        {hasGiftWrap && (
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span>
                {giftWrapStyle?.name || 'Goi qua'}
              </span>
            </div>
            <span className="font-medium">
              +{formatCurrency(giftOptions.giftWrapPrice)}
            </span>
          </div>
        )}

        {/* Gift message */}
        {hasMessage && (
          <div className="text-sm">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <MessageSquare className="h-4 w-4" />
              <span>Loi nhan:</span>
            </div>
            <p className="ml-6 text-sm italic bg-white/50 dark:bg-black/20 rounded px-2 py-1">
              &ldquo;{truncateMessage(giftOptions.giftMessage, 100)}&rdquo;
            </p>
          </div>
        )}

        {/* Hide price */}
        {hasHidePrice && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <EyeOff className="h-4 w-4" />
            <span>Gia se duoc an tren hoa don</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Gift options line item for price breakdown
 */
export function GiftOptionsLineItem({
  giftOptions,
  className,
}: {
  giftOptions: GiftOptionsData;
  className?: string;
}) {
  if (!giftOptions.isGift || !giftOptions.hasGiftWrap || giftOptions.giftWrapPrice <= 0) {
    return null;
  }

  return (
    <div className={cn('flex items-center justify-between text-sm', className)}>
      <div className="flex items-center gap-2">
        <Gift className="h-4 w-4 text-muted-foreground" />
        <span>Phi goi qua</span>
      </div>
      <span>+{formatCurrency(giftOptions.giftWrapPrice)}</span>
    </div>
  );
}

/**
 * Inline gift badge for cart/checkout
 */
export function GiftBadge({
  giftOptions,
  className,
}: {
  giftOptions: GiftOptionsData;
  className?: string;
}) {
  if (!giftOptions.isGift) {
    return null;
  }

  return (
    <span
      className={cn(
        badgeClasses("secondary"),
        'bg-rose-100 text-rose-700 hover:bg-rose-100',
        'dark:bg-rose-900/30 dark:text-rose-300',
        className
      )}
    >
      <Gift className="h-3 w-3 mr-1" />
      Qua tang
    </span>
  );
}

/**
 * Full gift options display for order confirmation/details
 */
export function GiftOptionsDetail({
  giftOptions,
  giftWrapStyle,
  className,
}: {
  giftOptions: GiftOptionsData;
  giftWrapStyle?: GiftWrapStyle;
  className?: string;
}) {
  if (!giftOptions.isGift) {
    return null;
  }

  const hasGiftWrap = giftOptions.hasGiftWrap && giftOptions.giftWrapPrice > 0;
  const hasMessage = giftOptions.giftMessage.trim().length > 0;
  const hasHidePrice = giftOptions.hidePrice;

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center gap-2">
        <Gift className="h-5 w-5 text-primary" />
        <h4 className="font-semibold">Thong tin qua tang</h4>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Gift wrap details */}
        {hasGiftWrap && (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Kieu goi qua</p>
            <p className="font-medium">
              {giftWrapStyle?.name || 'Goi qua'} ({formatCurrency(giftOptions.giftWrapPrice)})
            </p>
            {giftWrapStyle?.description && (
              <p className="text-sm text-muted-foreground">
                {giftWrapStyle.description}
              </p>
            )}
          </div>
        )}

        {/* Hide price status */}
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Hoa don</p>
          <p className="font-medium flex items-center gap-2">
            {hasHidePrice ? (
              <>
                <EyeOff className="h-4 w-4" />
                An gia tren hoa don
              </>
            ) : (
              'Hien thi day du'
            )}
          </p>
        </div>
      </div>

      {/* Gift message */}
      {hasMessage && (
        <>
          <hr className="border-border" />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Loi nhan qua tang
            </p>
            <div className="p-4 rounded-lg bg-muted/50 italic">
              &ldquo;{giftOptions.giftMessage}&rdquo;
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Calculate total gift options fee
 */
export function calculateGiftOptionsFee(giftOptions: GiftOptionsData): number {
  if (!giftOptions.isGift) return 0;
  return giftOptions.hasGiftWrap ? giftOptions.giftWrapPrice : 0;
}

/**
 * Helper to truncate message with ellipsis
 */
function truncateMessage(message: string, maxLength: number): string {
  if (message.length <= maxLength) return message;
  return message.slice(0, maxLength).trim() + '...';
}
