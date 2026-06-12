'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { UserStatus } from '@/types';

interface UserStatusBadgeProps {
  status: UserStatus;
  className?: string;
}

const statusStyles: Record<
  UserStatus,
  { variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }
> = {
  ACTIVE: { variant: 'default', className: 'bg-green-600 hover:bg-green-700' },
  PENDING: { variant: 'secondary' },
  SUSPENDED: { variant: 'destructive' },
  DEACTIVATED: { variant: 'outline', className: 'text-muted-foreground' },
};

export function UserStatusBadge({ status, className }: UserStatusBadgeProps) {
  const t = useTranslations('admin.customers.status');
  const config = statusStyles[status];

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {t(status)}
    </Badge>
  );
}
