'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, X, Loader2, ShoppingBag, Tag, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getShimmerDataURL } from '@/components/ui/optimized-image';
import { PriceBreakdown } from './price-breakdown';
import { cn, formatCurrency } from '@/lib/utils';
import type { CartItem } from '@/types';

export interface OrderSummaryCardProps {
  /** Cart items */
  items: CartItem[];
  /** Subtotal before discounts */
  subtotal: number;
  /** Discount amount */
  discount?: number;
  /** Discount tooltip */
  discountTooltip?: string;
  /** Tax amount */
  tax: number;
  /** Tax rate percentage */
  taxRate?: number;
  /** Final total */
  total: number;
  /** Currency */
  currency?: 'VND' | 'USD';
  /** Whether quantities are editable */
  editable?: boolean;
  /** Callback when quantity changes */
  onQuantityChange?: (productId: string, quantity: number) => Promise<void>;
  /** Callback when item is removed */
  onRemoveItem?: (productId: string) => Promise<void>;
  /** Whether the summary is loading */
  isLoading?: boolean;
  /** Show coupon input */
  showCouponInput?: boolean;
  /** Coupon input component */
  couponInput?: React.ReactNode;
  /** Applied coupon code */
  appliedCoupon?: string | null;
  /** Submit button component */
  submitButton?: React.ReactNode;
  /** Footer content (terms, support, etc.) */
  footerContent?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Whether to use sticky positioning */
  sticky?: boolean;
  /** Max height for items list */
  maxItemsHeight?: number;
}

/**
 * Order Summary Card with editable quantities, thumbnails, and price breakdown
 * Supports sticky positioning and mobile responsive design
 */
export function OrderSummaryCard({
  items,
  subtotal,
  discount = 0,
  discountTooltip,
  tax,
  taxRate = 8,
  total,
  currency = 'VND',
  editable = false,
  onQuantityChange,
  onRemoveItem,
  isLoading = false,
  showCouponInput = false,
  couponInput,
  appliedCoupon,
  submitButton,
  footerContent,
  className,
  sticky = true,
  maxItemsHeight = 300,
}: OrderSummaryCardProps) {
  const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set());
  const [showCoupon, setShowCoupon] = useState(showCouponInput || !!appliedCoupon);

  const formatPrice = (amount: number) => {
    if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(amount);
    }
    return formatCurrency(amount, 'VND', 'vi-VN');
  };

  const handleQuantityChange = async (productId: string, newQuantity: number) => {
    if (!onQuantityChange || newQuantity < 1) return;

    setUpdatingItems((prev) => new Set(prev).add(productId));
    try {
      await onQuantityChange(productId, newQuantity);
    } finally {
      setUpdatingItems((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  };

  const handleRemoveItem = async (productId: string) => {
    if (!onRemoveItem) return;

    setUpdatingItems((prev) => new Set(prev).add(productId));
    try {
      await onRemoveItem(productId);
    } finally {
      setUpdatingItems((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  };

  const isItemUpdating = (productId: string) => updatingItems.has(productId);

  return (
    <div
      className={cn(
        "bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm",
        sticky && 'lg:sticky lg:top-20',
        className
      )}
    >
      <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-4">
        <div className="leading-none font-semibold flex items-center gap-2">
          <ShoppingBag className="h-5 w-5" />
          Thong tin don hang
          <span className="text-sm font-normal text-muted-foreground">
            ({items.length} san pham)
          </span>
        </div>
      </div>

      <div className="px-6 space-y-4">
        {/* Items List */}
        <ScrollArea
          className="pr-4"
          style={{ maxHeight: maxItemsHeight }}
        >
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.productId}
                className={cn(
                  'flex gap-3 p-2 rounded-lg transition-colors',
                  isItemUpdating(item.productId) && 'opacity-50',
                  'hover:bg-muted/50'
                )}
              >
                {/* Product Thumbnail */}
                <Link
                  href={`/products/${item.productSlug}`}
                  className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md bg-muted"
                >
                  <Image
                    src={item.productImage || '/images/placeholder.svg'}
                    alt={item.productName}
                    fill
                    className="object-cover"
                    sizes="64px"
                    placeholder="blur"
                    blurDataURL={getShimmerDataURL(64, 64)}
                    loading="lazy"
                  />
                </Link>

                {/* Product Info */}
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="text-sm font-medium line-clamp-2 hover:text-primary transition-colors"
                  >
                    {item.productName}
                  </Link>

                  {/* Price & Quantity */}
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-sm text-muted-foreground">
                      {formatPrice(item.price)}
                    </span>

                    {/* Quantity Controls */}
                    {editable && onQuantityChange ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => handleQuantityChange(item.productId, item.quantity - 1)}
                          disabled={item.quantity <= 1 || isItemUpdating(item.productId)}
                          aria-label="Giam so luong"
                        >
                          {isItemUpdating(item.productId) ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Minus className="h-3 w-3" />
                          )}
                        </Button>
                        <span className="w-8 text-center text-sm font-medium">
                          {item.quantity}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => handleQuantityChange(item.productId, item.quantity + 1)}
                          disabled={isItemUpdating(item.productId)}
                          aria-label="Tang so luong"
                        >
                          {isItemUpdating(item.productId) ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                        </Button>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        x{item.quantity}
                      </span>
                    )}
                  </div>

                  {/* Line Total */}
                  <div className="mt-1 text-sm font-medium">
                    {formatPrice(item.price * item.quantity)}
                  </div>
                </div>

                {/* Remove Button */}
                {editable && onRemoveItem && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 flex-shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleRemoveItem(item.productId)}
                    disabled={isItemUpdating(item.productId)}
                    aria-label="Xoa san pham"
                  >
                    {isItemUpdating(item.productId) ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5" />
                    )}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>

        <hr className="border-border" />

        {/* Coupon Section */}
        {(couponInput || showCouponInput) && (
          <>
            <Collapsible open={showCoupon || !!appliedCoupon} onOpenChange={setShowCoupon}>
              {!showCoupon && !appliedCoupon && (
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors w-full py-2"
                  >
                    <Tag className="h-4 w-4" />
                    <span>Ban co ma giam gia?</span>
                    <ChevronDown className="h-4 w-4 ml-auto" />
                  </button>
                </CollapsibleTrigger>
              )}
              <CollapsibleContent className="overflow-hidden data-[state=open]:animate-slide-up">
                <div className="pt-2">
                  <div className="flex items-center gap-2 mb-2">
                    <Tag className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Ma giam gia</span>
                  </div>
                  {couponInput}
                </div>
              </CollapsibleContent>
            </Collapsible>
            <hr className="border-border" />
          </>
        )}

        {/* Price Breakdown */}
        <PriceBreakdown
          subtotal={subtotal}
          discount={discount}
          discountTooltip={discountTooltip}
          tax={tax}
          taxRate={taxRate}
          total={total}
          currency={currency}
        />

        {/* Submit Button */}
        {submitButton && (
          <div className="pt-2">
            {submitButton}
          </div>
        )}

        {/* Footer Content */}
        {footerContent}
      </div>
    </div>
  );
}

/**
 * Mobile Order Summary (collapsible)
 */
export function OrderSummaryMobile({
  items,
  total,
  currency = 'VND',
  className,
  children,
}: {
  items: CartItem[];
  total: number;
  currency?: 'VND' | 'USD';
  className?: string;
  children?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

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
    <div className={cn('lg:hidden', className)}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              Xem don hang ({items.length} san pham)
            </span>
            <span className="font-bold">{formatPrice(total)}</span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-4">
          {children}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
