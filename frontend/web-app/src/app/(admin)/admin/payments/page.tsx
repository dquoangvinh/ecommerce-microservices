'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';

// shadcn/ui components
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Search, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PaymentDetailModal } from '@/components/admin/payments/payment-detail-modal';
import { getPaymentsColumns } from '@/components/admin/payments/payments-columns';
import { AdminDataTable } from '@/components/admin/shared/admin-data-table';
import { usePayments } from '@/hooks/use-payments';
import type { Payment } from '@/types';

const STATUS_TABS = ['all', 'PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED'] as const;

// --- Component ---

export default function AdminPaymentsPage() {
  const router = useRouter();
  const t = useTranslations('admin.payments');
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search input (300ms)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  // Pagination
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  // Modal
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Query
  const {
    data: paymentsData,
    isLoading: queryLoading,
    isFetching,
  } = usePayments(page, pageSize, statusFilter || undefined);

  useEffect(() => {
    if (!queryLoading) setIsLoading(false);
  }, [queryLoading]);

  // Client-side search filter
  const filteredPayments = useMemo(() => {
    return (paymentsData?.content || []).filter((payment) => {
      if (debouncedSearch) {
        const query = debouncedSearch.toLowerCase();
        return (
          payment.id.toLowerCase().includes(query) ||
          payment.orderId.toLowerCase().includes(query) ||
          (payment.transactionId?.toLowerCase().includes(query) ?? false)
        );
      }
      return true;
    });
  }, [paymentsData?.content, debouncedSearch]);

  const totalElements = paymentsData?.totalElements || 0;
  const totalPages = paymentsData?.totalPages || 0;

  const handleViewDetail = useCallback((payment: Payment) => {
    setSelectedPayment(payment);
    setShowDetailModal(true);
  }, []);

  const handleViewOrder = useCallback(
    (orderId: string) => {
      router.push(`/admin/orders/${orderId}`);
    },
    [router]
  );

  // Columns (memoized)
  const columns = useMemo(
    () => getPaymentsColumns({ onViewDetail: handleViewDetail, t }),
    [handleViewDetail, t]
  );

  // --- Loading skeleton ---

  if (isLoading) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            <Skeleton className="h-4 w-48 mb-4" />
            <div className="flex items-center justify-between">
              <div>
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-64 mt-2" />
              </div>
            </div>
          </div>
          <div className="px-4 lg:px-6">
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="px-4 lg:px-6">
            <Card>
              <CardContent className="pt-6">
                <Skeleton className="h-10 w-full mb-4" />
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // --- Render ---

  return (
    <>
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
                  <BreadcrumbPage>{t('breadcrumb.payments')}</BreadcrumbPage>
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

          {/* Status Tabs */}
          <div className="px-4 lg:px-6 overflow-x-auto">
            <Tabs
              value={statusFilter || 'all'}
              onValueChange={(v) => {
                setStatusFilter(v === 'all' ? '' : v);
                setPage(0);
              }}
            >
              <TabsList>
                {STATUS_TABS.map((tab) => {
                  const labelKey = tab === 'all' ? 'allStatus' : tab.toLowerCase();
                  return (
                    <TabsTrigger key={tab} value={tab}>
                      {t(`filter.${labelKey}`)}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          </div>

          {/* Payments Table */}
          <div className={cn('px-4 lg:px-6 transition-opacity', isFetching && 'opacity-50 pointer-events-none')}>
            <AdminDataTable
              columns={columns}
              data={filteredPayments}
              isLoading={queryLoading}
              pageIndex={page}
              pageSize={pageSize}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
              emptyIcon={<CreditCard className="mx-auto h-12 w-12 text-muted-foreground/50" aria-hidden="true" />}
              emptyTitle={t('table.noPayments')}
              toolbar={
                <div className="relative max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    placeholder={t('search.placeholder')}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="pl-10"
                  />
                </div>
              }
              t={{
                showing: t('pagination.showing', { count: '{count}', total: '{total}' }),
                empty: t('table.noPayments'),
                columns: 'Cột',
                rowsPerPage: t('pagination.rowsPerPage'),
                pageOf: t('pagination.pageOf', { current: '{current}', total: '{total}' }),
              }}
            />
          </div>
        </div>
      </div>

      {/* Payment Detail Modal */}
      <PaymentDetailModal
        payment={selectedPayment}
        open={showDetailModal}
        onOpenChange={setShowDetailModal}
        onViewOrder={handleViewOrder}
      />
    </>
  );
}
