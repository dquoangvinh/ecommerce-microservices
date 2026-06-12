'use client';

import type { PaymentMethod } from '@/types';
import { cn, badgeClasses } from '@/lib/utils';
import {
  Banknote,
  Truck,
  QrCode,
  Wallet,
} from 'lucide-react';

interface PaymentMethodBadgeProps {
  method: PaymentMethod;
  className?: string;
  showIcon?: boolean;
}

const methodConfig: Record<
  PaymentMethod,
  { label: string; icon: React.ElementType; className?: string }
> = {
  VNPAY: {
    label: 'VNPay',
    icon: Banknote,
    className: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
  },
  MOMO: {
    label: 'MoMo',
    icon: Wallet,
    className: 'bg-pink-50 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
  },
  BANK_TRANSFER: {
    label: 'Chuyển khoản (VietQR)',
    icon: QrCode,
    className: 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300',
  },
  COD: {
    label: 'Thanh toán khi nhận hàng',
    icon: Truck,
    className: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
};

export function PaymentMethodBadge({
  method,
  className,
  showIcon = true,
}: PaymentMethodBadgeProps) {
  const config = methodConfig[method] || {
    label: method,
    icon: Banknote,
  };

  const Icon = config.icon;

  return (
    <span
      className={cn(badgeClasses("outline"), 'gap-1.5', config.className, className)}
    >
      {showIcon && <Icon className="h-3 w-3" aria-hidden="true" />}
      {config.label}
    </span>
  );
}
