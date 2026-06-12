'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { InventoryStatus } from '@/types';

interface InventoryStatusBadgeProps {
  status: InventoryStatus;
  className?: string;
}

const statusStyles: Record<
  InventoryStatus,
  { variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }
> = {
  IN_STOCK: { variant: 'default', className: 'bg-green-600 hover:bg-green-700' },
  LOW_STOCK: { variant: 'secondary', className: 'bg-yellow-600 hover:bg-yellow-700 text-white' },
  OUT_OF_STOCK: { variant: 'destructive' },
};

export function InventoryStatusBadge({ status, className }: InventoryStatusBadgeProps) {
  const t = useTranslations('admin.inventory.status');
  const config = statusStyles[status];

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {t(status)}
    </Badge>
  );
}

export function getInventoryStatusLabel(status: InventoryStatus): string {
  // Fallback for non-component usage
  const labels: Record<InventoryStatus, string> = {
    IN_STOCK: 'Còn hàng',
    LOW_STOCK: 'Còn ít',
    OUT_OF_STOCK: 'Hết hàng',
  };
  return labels[status] ?? status;
}
