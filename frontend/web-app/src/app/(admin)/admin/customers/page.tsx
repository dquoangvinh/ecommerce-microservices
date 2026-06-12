'use client';

import { useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { RowSelectionState } from '@tanstack/react-table';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Loader2, UserCheck, UserX } from 'lucide-react';
import { getCustomersColumns } from '@/components/admin/users/customers-columns';
import { CustomersDataTable } from '@/components/admin/users/customers-data-table';
import { CustomerQuickPreviewSheet } from '@/components/admin/users/customer-quick-preview-sheet';
import { UserFilters } from '@/components/admin/users/user-filters';
import { useAdminUsers } from '@/hooks/use-admin-users';
import { adminUsersApi } from '@/lib/api/admin-users';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import type { AdminUser, AdminUserFilters } from '@/types';

export default function AdminCustomersPage() {
  const t = useTranslations('admin.customers');
  const tTable = useTranslations('admin.customers.table');

  // State
  const [filters, setFilters] = useState<AdminUserFilters>({});
  const [page, setPage] = useState(0);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [previewUser, setPreviewUser] = useState<AdminUser | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const [bulkActionRunning, setBulkActionRunning] = useState(false);

  const { data: session } = useSession();

  // Queries
  const {
    data: usersResponse,
    isLoading: usersLoading,
    refetch: refetchUsers,
  } = useAdminUsers(filters, { page, size: pageSize });

  // Handlers
  const handleFiltersChange = useCallback((newFilters: AdminUserFilters) => {
    setFilters(newFilters);
    setPage(0);
    setRowSelection({});
  }, []);

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    setRowSelection({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleStatus = useCallback(async (user: AdminUser) => {
    const isSuspended = user.status === 'SUSPENDED' || user.status === 'DEACTIVATED';
    const newStatus = isSuspended ? 'ACTIVE' : 'SUSPENDED';
    try {
      await adminUsersApi.toggleStatus(user.id, newStatus, session?.accessToken);
      toast.success(t('actions.statusUpdated', { status: t(`status.${newStatus}`) }));
      refetchUsers();
    } catch {
      toast.error(t('actions.statusUpdateFailed'));
    }
  }, [session?.accessToken, t, refetchUsers]);

  // Derive selected users (with status) from rowSelection (keyed by row index)
  // + current page data. Status drives state-aware bulk action enablement —
  // mirrors the orders bulk pattern (Eleken/Baymard: disable inapplicable
  // bulk actions, don't let the user click and 400/no-op).
  const users = usersResponse?.content ?? [];
  const selectedUsers = useMemo(() => {
    return Object.keys(rowSelection)
      .map((idx) => users[Number(idx)])
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
  }, [rowSelection, users]);
  const selectedIds = useMemo<string[]>(
    () => selectedUsers.map((u) => u.id),
    [selectedUsers]
  );
  const hasInactiveSelected = useMemo(
    () => selectedUsers.some((u) => u.status !== 'ACTIVE'),
    [selectedUsers]
  );
  const hasActiveSelected = useMemo(
    () => selectedUsers.some((u) => u.status === 'ACTIVE'),
    [selectedUsers]
  );

  const runBulkStatusUpdate = useCallback(
    async (newStatus: 'ACTIVE' | 'SUSPENDED') => {
      if (selectedIds.length === 0) return;
      setBulkActionRunning(true);
      try {
        const results = await Promise.allSettled(
          selectedIds.map((id) =>
            adminUsersApi.toggleStatus(id, newStatus, session?.accessToken)
          )
        );
        const failed = results.filter((r) => r.status === 'rejected').length;
        const succeeded = results.length - failed;
        if (succeeded > 0) {
          toast.success(
            t('actions.bulkStatusUpdated', {
              count: succeeded,
              status: t(`status.${newStatus}`),
            })
          );
        }
        if (failed > 0) {
          toast.error(
            t('actions.bulkStatusPartialFailure', { count: failed })
          );
        }
        setRowSelection({});
        refetchUsers();
      } finally {
        setBulkActionRunning(false);
      }
    },
    [selectedIds, session?.accessToken, t, refetchUsers]
  );

  // Columns (memoized)
  const columns = useMemo(
    () =>
      getCustomersColumns({
        t: tTable,
        onPreview: setPreviewUser,
        onToggleStatus: handleToggleStatus,
      }),
    [tTable, handleToggleStatus]
  );

  const totalPages = usersResponse?.totalPages ?? 0;
  const totalElements = usersResponse?.totalElements ?? 0;
  const isLoading = usersLoading;

  if (isLoading && users.length === 0) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="px-4 lg:px-6">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 mt-2" />
          </div>
          <div className="px-4 lg:px-6">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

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
                <BreadcrumbPage>{t('breadcrumb.customers')}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Page Header */}
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
          </div>
        </div>

        {/* Users List */}
        <div className="px-4 lg:px-6">
          <CustomersDataTable
            columns={columns}
            data={users}
            isLoading={isLoading}
            pageIndex={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={handlePageChange}
            onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            toolbar={
              <div className="flex w-full flex-col gap-3">
                <UserFilters
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                />
                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
                    <span className="text-sm text-muted-foreground">
                      {t('actions.bulkSelectedPrefix', { count: selectedIds.length })}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runBulkStatusUpdate('ACTIVE')}
                      disabled={bulkActionRunning || !hasInactiveSelected}
                      title={!hasInactiveSelected ? 'Người dùng đã chọn đều đang hoạt động' : undefined}
                    >
                      {bulkActionRunning ? (
                        <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                      ) : (
                        <UserCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                      )}
                      {t('actions.bulkActivate')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runBulkStatusUpdate('SUSPENDED')}
                      disabled={bulkActionRunning || !hasActiveSelected}
                      title={!hasActiveSelected ? 'Không có người dùng đang hoạt động trong lựa chọn' : undefined}
                    >
                      {bulkActionRunning ? (
                        <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                      ) : (
                        <UserX className="mr-2 h-4 w-4" aria-hidden="true" />
                      )}
                      {t('actions.bulkSuspend')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setRowSelection({})}
                      disabled={bulkActionRunning}
                    >
                      {t('actions.bulkClear')}
                    </Button>
                  </div>
                )}
              </div>
            }
            t={tTable}
          />
        </div>
      </div>

      {/* Quick Preview Sheet */}
      <CustomerQuickPreviewSheet
        user={previewUser}
        open={!!previewUser}
        onOpenChange={(open) => { if (!open) setPreviewUser(null); }}
      />
    </div>
  );
}
