'use client';

import { useTranslations } from 'next-intl';
import {
  CreditCard,
  Wallet,
  Building2,
  Truck,
  QrCode,
  Smartphone,
  Banknote,
  Shield,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Payment method icon mapping
export type PaymentMethodType =
  | 'VNPAY'
  | 'MOMO'
  | 'ZALOPAY'
  | 'BANK_TRANSFER'
  | 'COD'
  | 'INSTALLMENT';

interface PaymentIconProps {
  method: PaymentMethodType;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

/**
 * Returns the appropriate icon component for a payment method
 */
export function PaymentIcon({ method, className, size = 'md' }: PaymentIconProps) {
  const sizeClass = sizeClasses[size];
  const combinedClassName = cn(sizeClass, className);

  switch (method) {
    case 'VNPAY':
      return <Wallet className={combinedClassName} />;
    case 'MOMO':
      return <Smartphone className={combinedClassName} />;
    case 'ZALOPAY':
      return <Smartphone className={combinedClassName} />;
    case 'BANK_TRANSFER':
      return <Building2 className={combinedClassName} />;
    case 'COD':
      return <Truck className={combinedClassName} />;
    case 'INSTALLMENT':
      return <Banknote className={combinedClassName} />;
    default:
      return <Wallet className={combinedClassName} />;
  }
}

/**
 * Trust badge component showing payment security
 */
interface TrustBadgeProps {
  className?: string;
  variant?: 'full' | 'compact';
}

export function TrustBadges({ className, variant = 'full' }: TrustBadgeProps) {
  return (
    <TrustBadgesInner className={className} variant={variant} />
  );
}

function TrustBadgesInner({ className, variant = 'full' }: TrustBadgeProps) {
  const t = useTranslations('payment');

  return (
    <div className={cn('space-y-3', className)}>
      {/* Security message */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Lock className="h-4 w-4 text-green-600 dark:text-green-400" />
        <span>{t('encryptedSecure')}</span>
      </div>

      {/* Trust badges row */}
      <div className="flex flex-wrap items-center gap-3">
        {/* SSL Badge */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800">
          <Shield className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
          <span className="text-xs font-medium text-green-700 dark:text-green-400">SSL 256-bit</span>
        </div>

        {/* Payment logos */}
        {variant === 'full' && (
          <>
            <PaymentLogoBadge name="VNPay" color="blue" />
            <PaymentLogoBadge name="Visa" color="blue" />
            <PaymentLogoBadge name="Mastercard" color="orange" />
            <PaymentLogoBadge name="JCB" color="red" />
          </>
        )}
      </div>

      {/* Verified badge */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <CheckCircle2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
        <span>{t('verifiedBy')}</span>
      </div>
    </div>
  );
}

/**
 * Payment logo badge component (placeholder until real logos are added)
 */
interface PaymentLogoBadgeProps {
  name: string;
  color?: 'blue' | 'orange' | 'red' | 'pink' | 'green';
  className?: string;
}

const colorClasses = {
  blue: 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400',
  orange: 'bg-orange-50 dark:bg-orange-950 border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-400',
  red: 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400',
  pink: 'bg-pink-50 dark:bg-pink-950 border-pink-200 dark:border-pink-800 text-pink-700 dark:text-pink-400',
  green: 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400',
};

export function PaymentLogoBadge({ name, color = 'blue', className }: PaymentLogoBadgeProps) {
  return (
    <div
      className={cn(
        'px-2 py-0.5 rounded text-[10px] font-semibold border',
        colorClasses[color],
        className
      )}
    >
      {name}
    </div>
  );
}

/**
 * E-wallet brand colors mapping
 */
export const eWalletBrands = {
  MOMO: {
    name: 'MoMo',
    color: 'pink',
  },
  ZALOPAY: {
    name: 'ZaloPay',
    color: 'blue',
  },
} as const;
