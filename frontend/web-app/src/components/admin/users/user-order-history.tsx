'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Package,
  ExternalLink,
  Clock,
  Truck,
  CheckCircle,
  XCircle,
  CreditCard,
  ShoppingBag,
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn, badgeClasses, type BadgeVariant } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { UserOrderSummary } from '@/types';

interface UserOrderHistoryProps {
  orders: UserOrderSummary[];
  isLoading?: boolean;
  totalCount?: number;
  onLoadMore?: () => void;
  hasMore?: boolean;
}

type OrderStatus = UserOrderSummary['status'];

const statusVariants: Record<
  OrderStatus,
  { variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: typeof Clock }
> = {
  PENDING: { variant: 'secondary', icon: Clock },
  PROCESSING: { variant: 'secondary', icon: Package },
  PAID: { variant: 'default', icon: CreditCard },
  SHIPPED: { variant: 'default', icon: Truck },
  DELIVERED: { variant: 'default', icon: CheckCircle },
  CANCELLED: { variant: 'destructive', icon: XCircle },
  REFUNDED: { variant: 'outline', icon: XCircle },
};

function formatDate(dateString?: string) {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatCurrency(amount: number, currency: string = 'VND') {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency,
  }).format(amount);
}

function OrdersSkeleton() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell>
            <Skeleton className="h-4 w-24" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-24" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-8 w-16" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

export function UserOrderHistory({
  orders,
  isLoading,
  totalCount,
  onLoadMore,
  hasMore,
}: UserOrderHistoryProps) {
  const t = useTranslations('admin.customers.orderHistory');

  const getStatusConfig = (status: OrderStatus) => {
    const variant = statusVariants[status] ?? { variant: 'outline' as const, icon: Package };
    const label = status in statusVariants ? t(`status.${status}`) : status;
    return { ...variant, label };
  };

  return (
    <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
      <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
        <div className={cn("leading-none font-semibold text-balance", "flex items-center gap-2")}>
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          {t('title')}
        </div>
        <div className="text-muted-foreground text-sm">
          {totalCount !== undefined
            ? t('subtitleWithCount', { count: totalCount })
            : t('subtitleGeneric')}
        </div>
      </div>

      <div className="px-6">
        {isLoading && orders.length === 0 ? (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('headers.order')}</TableHead>
                  <TableHead>{t('headers.status')}</TableHead>
                  <TableHead>{t('headers.items')}</TableHead>
                  <TableHead>{t('headers.total')}</TableHead>
                  <TableHead>{t('headers.date')}</TableHead>
                  <TableHead className="w-[80px]">{t('headers.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <OrdersSkeleton />
              </TableBody>
            </Table>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingBag className="h-12 w-12 text-muted-foreground mx-auto mb-4" aria-hidden="true" />
            <p className="text-lg font-medium">{t('emptyTitle')}</p>
            <p className="text-sm text-muted-foreground">
              {t('emptyDesc')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('headers.order')}</TableHead>
                    <TableHead>{t('headers.status')}</TableHead>
                    <TableHead>{t('headers.items')}</TableHead>
                    <TableHead>{t('headers.total')}</TableHead>
                    <TableHead>{t('headers.date')}</TableHead>
                    <TableHead className="w-[80px]">{t('headers.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const config = getStatusConfig(order.status);
                    return (
                      <TableRow key={order.id}>
                        <TableCell>
                          <span className="font-mono text-sm">
                            #{order.orderNumber}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className={cn(badgeClasses(config.variant as BadgeVariant), "gap-1")}>
                            <config.icon className="h-3 w-3" aria-hidden="true" />
                            {config.label}
                          </span>
                        </TableCell>
                        <TableCell>{t('itemsCount', { count: order.itemCount })}</TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {formatCurrency(order.totalAmount, order.currency)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(order.createdAt)}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" asChild aria-label={t('viewOrder')}>
                            <Link href={`/admin/orders/${order.id}`}>
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Load More */}
            {hasMore && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  onClick={onLoadMore}
                  disabled={isLoading}
                >
                  {isLoading ? t('loading') : t('loadMore')}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
