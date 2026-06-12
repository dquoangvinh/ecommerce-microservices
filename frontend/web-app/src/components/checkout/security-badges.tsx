'use client';

import { Lock, Shield, CreditCard } from 'lucide-react';
import { cn, badgeClasses } from '@/lib/utils';

interface SecurityBadgesProps {
  /** Additional CSS classes */
  className?: string;
  /** Show compact version (icons only) */
  compact?: boolean;
}

// Payment provider configuration
const paymentProviders = [
  { name: 'VNPay', logo: '/images/payments/vnpay.svg', alt: 'VNPay' },
  { name: 'MoMo', logo: '/images/payments/momo.svg', alt: 'MoMo' },
  { name: 'ZaloPay', logo: '/images/payments/zalopay.svg', alt: 'ZaloPay' },
  { name: 'Visa', logo: '/images/payments/visa.svg', alt: 'Visa' },
  { name: 'Mastercard', logo: '/images/payments/mastercard.svg', alt: 'Mastercard' },
];

/**
 * Payment provider logo placeholder component
 * Falls back to text if image not available
 */
function PaymentLogo({ provider }: { provider: typeof paymentProviders[0] }) {
  return (
    <div
      className="flex items-center justify-center h-6 px-2 bg-muted/50 rounded text-[10px] font-medium text-muted-foreground"
      title={provider.name}
    >
      {provider.name}
    </div>
  );
}

/**
 * Security badges component for checkout
 * Displays SSL encryption badge and payment provider logos
 */
export function SecurityBadges({ className, compact = false }: SecurityBadgesProps) {
  return (
    <div className={cn('space-y-3', className)}>
      {/* SSL Security Badge */}
      <div className="flex items-center gap-2">
        <span className={cn(badgeClasses("outline"), "gap-1.5 text-green-700 border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800 dark:text-green-400")}>
          <Lock className="h-3 w-3" />
          <span className="text-[10px] font-medium">SSL</span>
        </span>
        {!compact && (
          <span className="text-xs text-muted-foreground">
            Ma hoa 256-bit SSL
          </span>
        )}
      </div>

      {/* Secure Checkout Badge */}
      <div className="flex items-center gap-2">
        <span className={cn(badgeClasses("outline"), "gap-1.5 text-blue-700 border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-400")}>
          <Shield className="h-3 w-3" />
          {!compact && <span className="text-[10px] font-medium">Thanh toan an toan</span>}
        </span>
      </div>

      {/* Payment Providers */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <CreditCard className="h-3 w-3" />
          <span className="text-[10px]">Chap nhan thanh toan</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {paymentProviders.map((provider) => (
            <PaymentLogo key={provider.name} provider={provider} />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Inline version of security badges for tighter spaces
 */
export function SecurityBadgesInline({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <span className={cn(badgeClasses("outline"), "gap-1 text-green-700 border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800 dark:text-green-400 py-0.5")}>
        <Lock className="h-2.5 w-2.5" />
        <span className="text-[9px]">SSL 256-bit</span>
      </span>
      <span className={cn(badgeClasses("outline"), "gap-1 text-blue-700 border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-400 py-0.5")}>
        <Shield className="h-2.5 w-2.5" />
        <span className="text-[9px]">An toan</span>
      </span>
    </div>
  );
}
