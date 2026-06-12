'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  MapPin,
  CreditCard,
  Package,
  Pencil,
  Check,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getShimmerDataURL } from '@/components/ui/optimized-image';
import { PriceBreakdown } from './price-breakdown';
import { cn, formatCurrency } from '@/lib/utils';
import type { CartItem, Address } from '@/types';

export interface OrderReviewData {
  /** Cart items */
  items: CartItem[];
  /** Shipping address */
  shippingAddress: Address;
  /** Payment method */
  paymentMethod: string;
  /** Payment method display name */
  paymentMethodName: string;
  /** Order notes */
  notes?: string;
}

export interface OrderReviewPricing {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  taxRate?: number;
  currency?: 'VND' | 'USD';
}

export interface OrderReviewStepProps {
  /** Order data to review */
  data: OrderReviewData;
  /** Pricing information */
  pricing: OrderReviewPricing;
  /** Applied coupon code */
  appliedCoupon?: string | null;
  /** Callback when edit address is clicked */
  onEditAddress?: () => void;
  /** Callback when edit payment is clicked */
  onEditPayment?: () => void;
  /** Whether the form is submitting */
  isSubmitting?: boolean;
  /** Submit button text */
  submitButtonText?: string;
  /** Callback when form is submitted */
  onSubmit?: () => void;
  /** Whether to require confirmation checkbox */
  requireConfirmation?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Whether to show edit links */
  showEditLinks?: boolean;
}

/**
 * Order Review Step - Final confirmation before checkout
 * Shows all order details with edit links
 */
export function OrderReviewStep({
  data,
  pricing,
  appliedCoupon,
  onEditAddress,
  onEditPayment,
  isSubmitting = false,
  submitButtonText = 'Xac nhan dat hang',
  onSubmit,
  requireConfirmation = true,
  className,
  showEditLinks = true,
}: OrderReviewStepProps) {
  const [isConfirmed, setIsConfirmed] = useState(false);
  const {
    subtotal,
    discount,
    tax,
    total,
    taxRate = 8,
    currency = 'VND',
  } = pricing;

  const formatPrice = (amount: number) => {
    if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(amount);
    }
    return formatCurrency(amount, 'VND', 'vi-VN');
  };

  const formatAddress = (address: Address) => {
    const parts = [
      address.addressLine1,
      address.addressLine2,
      address.city,
      address.state,
      address.postalCode,
      address.country,
    ].filter(Boolean);
    return parts.join(', ');
  };

  const canSubmit = !requireConfirmation || isConfirmed;

  return (
    <div className={cn('space-y-6', className)}>
      {/* Review Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-semibold">Xem lai don hang</h2>
        <p className="text-sm text-muted-foreground">
          Vui long kiem tra lai thong tin truoc khi dat hang
        </p>
      </div>

      {/* Shipping Address */}
      <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
        <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
          <div className="leading-none font-semibold text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Dia chi giao hang
            </span>
            {showEditLinks && onEditAddress && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1"
                onClick={onEditAddress}
              >
                <Pencil className="h-3 w-3" />
                Sua
              </Button>
            )}
          </div>
        </div>
        <div className="px-6 space-y-1">
          <p className="font-medium">{data.shippingAddress.fullName}</p>
          <p className="text-sm text-muted-foreground">{data.shippingAddress.phone}</p>
          <p className="text-sm">{formatAddress(data.shippingAddress)}</p>
        </div>
      </div>

      {/* Payment Method */}
      <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
        <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
          <div className="leading-none font-semibold text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              Phuong thuc thanh toan
            </span>
            {showEditLinks && onEditPayment && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1"
                onClick={onEditPayment}
              >
                <Pencil className="h-3 w-3" />
                Sua
              </Button>
            )}
          </div>
        </div>
        <div className="px-6">
          <p className="font-medium">{data.paymentMethodName}</p>
        </div>
      </div>

      {/* Order Items */}
      <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
        <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
          <div className="leading-none font-semibold text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            San pham ({data.items.length})
          </div>
        </div>
        <div className="px-6">
          <ScrollArea className="max-h-[300px] pr-4">
            <div className="space-y-3">
              {data.items.map((item) => (
                <div key={item.productId} className="flex gap-3">
                  <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-md bg-muted">
                    <Image
                      src={item.productImage || '/images/placeholder.svg'}
                      alt={item.productName}
                      fill
                      className="object-cover"
                      sizes="56px"
                      placeholder="blur"
                      blurDataURL={getShimmerDataURL(56, 56)}
                      loading="lazy"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-1">{item.productName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatPrice(item.price)} x {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-medium">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Order Notes */}
      {data.notes && (
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
            <div className="leading-none font-semibold text-base">Ghi chu</div>
          </div>
          <div className="px-6">
            <p className="text-sm text-muted-foreground">{data.notes}</p>
          </div>
        </div>
      )}

      {/* Price Summary */}
      <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
        <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
          <div className="leading-none font-semibold text-base">Tong thanh toan</div>
          {appliedCoupon && (
            <div className="text-muted-foreground text-sm flex items-center gap-1">
              <Check className="h-3 w-3 text-green-500" />
              Ma giam gia: <span className="font-medium">{appliedCoupon}</span>
            </div>
          )}
        </div>
        <div className="px-6">
          <PriceBreakdown
            subtotal={subtotal}
            discount={discount}
            discountTooltip={appliedCoupon ? `Ma giam gia: ${appliedCoupon}` : undefined}
            tax={tax}
            taxRate={taxRate}
            total={total}
            currency={currency}
          />
        </div>
      </div>

      {/* Confirmation Checkbox */}
      {requireConfirmation && (
        <div className="flex items-start space-x-3 p-4 rounded-lg border bg-muted/30">
          <Checkbox
            id="confirm-order"
            checked={isConfirmed}
            onCheckedChange={(checked) => setIsConfirmed(checked === true)}
            className="mt-0.5"
          />
          <div className="space-y-1">
            <label
              htmlFor="confirm-order"
              className="text-sm font-medium cursor-pointer leading-relaxed"
            >
              Toi da kiem tra va xac nhan thong tin don hang la chinh xac
            </label>
            <p className="text-xs text-muted-foreground">
              Toi dong y voi Dieu khoan dich vu va Chinh sach bao mat
            </p>
          </div>
        </div>
      )}

      {/* Warning if not confirmed */}
      {requireConfirmation && !isConfirmed && (
        <Alert variant="default" className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            Vui long xac nhan thong tin don hang truoc khi dat hang
          </AlertDescription>
        </Alert>
      )}

      {/* Submit Button */}
      {onSubmit && (
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={!canSubmit || isSubmitting}
          onClick={onSubmit}
        >
          {isSubmitting && (
            <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {submitButtonText}
        </Button>
      )}
    </div>
  );
}

/**
 * Compact review summary for inline display
 */
export function OrderReviewSummary({
  data,
  pricing,
  className,
}: {
  data: OrderReviewData;
  pricing: OrderReviewPricing;
  className?: string;
}) {
  const { currency = 'VND' } = pricing;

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
    <div className={cn('space-y-3 text-sm', className)}>
      {/* Address */}
      <div className="flex items-start gap-2">
        <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
        <div>
          <p className="font-medium">{data.shippingAddress.fullName}</p>
          <p className="text-muted-foreground">{data.shippingAddress.phone}</p>
        </div>
      </div>

      {/* Payment */}
      <div className="flex items-start gap-2">
        <CreditCard className="h-4 w-4 text-muted-foreground mt-0.5" />
        <p className="font-medium">{data.paymentMethodName}</p>
      </div>

      <hr className="border-border" />

      {/* Total */}
      <div className="flex justify-between font-semibold">
        <span>Tong cong</span>
        <span>{formatPrice(pricing.total)}</span>
      </div>
    </div>
  );
}
