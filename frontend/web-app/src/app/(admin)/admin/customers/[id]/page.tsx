'use client';

import { useCallback, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { toast } from 'sonner';
import { UserDetail } from '@/components/admin/users';
import {
  useAdminUser,
  useUserAddresses,
  useUpdateUser,
  useAdminUserOrders,
  useInvalidateAdminUsers,
} from '@/hooks/use-admin-users';
import type { Order, UpdateUserRequest, UserOrderSummary } from '@/types';

const ORDERS_PAGE_SIZE = 10;

function toOrderSummary(order: Order): UserOrderSummary {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalAmount: order.total,
    currency: 'VND',
    itemCount: order.items?.length ?? 0,
    createdAt: order.createdAt,
  };
}

export default function AdminCustomerDetailPage() {
  const params = useParams();
  const userId = params.id as string;
  const t = useTranslations('admin.customers');

  // Queries
  const {
    data: user,
    isLoading: userLoading,
    refetch: refetchUser,
  } = useAdminUser(userId);

  const {
    data: addresses,
    isLoading: addressesLoading,
  } = useUserAddresses(userId);

  // Orders (cross-service: order-service /api/v1/admin/orders?userId=…)
  const [ordersSize, setOrdersSize] = useState(ORDERS_PAGE_SIZE);
  const {
    data: ordersPage,
    isLoading: ordersLoading,
  } = useAdminUserOrders(userId, ordersSize);

  const ordersSummary = useMemo<UserOrderSummary[]>(
    () => (ordersPage?.content ?? []).map(toOrderSummary),
    [ordersPage]
  );

  const handleLoadMoreOrders = useCallback(() => {
    setOrdersSize((prev) => prev + ORDERS_PAGE_SIZE);
  }, []);

  // Mutations
  const updateUserMutation = useUpdateUser();
  const { invalidateUser } = useInvalidateAdminUsers();

  // Handlers
  const handleEditUser = useCallback(
    async (userId: string, data: UpdateUserRequest) => {
      try {
        await updateUserMutation.mutateAsync({ userId, data });
        toast.success(t('detail.updateSuccess'));
      } catch (error) {
        console.error('Update user error:', error);
        toast.error(t('detail.updateError'));
      }
    },
    [updateUserMutation, t]
  );

  const handleRefresh = useCallback(() => {
    invalidateUser(userId);
    refetchUser();
    toast.success(t('refreshed'));
  }, [userId, invalidateUser, refetchUser, t]);

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Breadcrumb */}
        <div className="px-4 lg:px-6">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/admin/dashboard">{t('breadcrumb.dashboard')}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/admin/customers">{t('breadcrumb.customers')}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t('detail.title')}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Page Header */}
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('detail.title')}</h1>
            <p className="text-sm text-muted-foreground">{t('detail.subtitle')}</p>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={userLoading}
            aria-label={t('refresh')}
          >
            <RefreshCw
              className={`h-4 w-4 ${userLoading ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
          </Button>
        </div>

        {/* User Detail */}
        <div className="px-4 lg:px-6">
          <UserDetail
            user={user ?? null}
            isLoading={userLoading}
            addresses={addresses ?? []}
            addressesLoading={addressesLoading}
            orders={ordersSummary}
            ordersLoading={ordersLoading}
            totalOrders={ordersPage?.totalElements}
            hasMoreOrders={ordersPage ? !ordersPage.last : false}
            onLoadMoreOrders={handleLoadMoreOrders}
            onEditUser={handleEditUser}
          />
        </div>
      </div>
    </div>
  );
}
