'use client';

import type { PaymentStatus } from '@/types';
import { cn, badgeClasses, type BadgeVariant } from '@/lib/utils';

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  className?: string;
}

const statusConfig: Record<
  PaymentStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }
> = {
  PENDING: {
    label: 'Chờ thanh toán',
    variant: 'outline',
    className: 'border-yellow-500 text-yellow-600 dark:text-yellow-400',
  },
  PROCESSING: {
    label: 'Đang xử lý',
    variant: 'secondary',
    className: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    variant: 'default',
    className: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  },
  FAILED: {
    label: 'Thất bại',
    variant: 'destructive',
  },
  CANCELLED: {
    label: 'Đã hủy',
    variant: 'outline',
    className: 'border-gray-400 text-gray-500',
  },
  REFUNDED: {
    label: 'Đã hoàn tiền',
    variant: 'secondary',
    className: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  },
};

export function PaymentStatusBadge({ status, className }: PaymentStatusBadgeProps) {
  const config = statusConfig[status] || {
    label: status,
    variant: 'outline' as const,
  };

  return (
    <span
      className={cn(badgeClasses(config.variant as BadgeVariant), config.className, className)}
    >
      {config.label}
    </span>
  );
}
