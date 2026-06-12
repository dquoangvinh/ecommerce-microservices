'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import type { RowSelectionState } from '@tanstack/react-table';

// shadcn/ui components
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Search,
  Package,
  Truck,
  CheckCircle,
  XCircle,
  Clock,
  DollarSign,
  ShoppingCart,
  CalendarIcon,
  TrendingUp,
  TrendingDown,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import type { Order } from '@/types';
import { adminOrdersApi, getOrderApiErrorMessage, type OrderStatus, type OrderStatsDto } from '@/lib/api/orders';
import { canCancel, commonNextStatus } from '@/lib/orders/transitions';
import { AdminDataTable } from '@/components/admin/shared/admin-data-table';
import { getOrdersColumns } from '@/components/admin/orders/orders-columns';

// --- Status config ---

const statusIconMap: Record<string, React.ElementType> = {
  PENDING: Clock,
  PAID: CheckCircle,
  PROCESSING: Package,
  SHIPPED: Truck,
  DELIVERED: CheckCircle,
  COMPLETED: CheckCircle,
  CANCELLED: XCircle,
  REFUNDED: DollarSign,
};

const statusBadgeClass: Record<string, string> = {
  PENDING: 'border-yellow-200 bg-yellow-100 text-yellow-800',
  PAID: 'border-blue-200 bg-blue-100 text-blue-800',
  PROCESSING: 'border-indigo-200 bg-indigo-100 text-indigo-800',
  SHIPPED: 'border-purple-200 bg-purple-100 text-purple-800',
  DELIVERED: 'border-green-200 bg-green-100 text-green-800',
  COMPLETED: 'border-emerald-200 bg-emerald-100 text-emerald-800',
  CANCELLED: '',
  REFUNDED: '',
};

function getStatusBadgeVariant(status: string): 'outline' | 'destructive' | 'secondary' {
  if (status === 'CANCELLED') return 'destructive';
  if (status === 'REFUNDED') return 'secondary';
  return 'outline';
}

function getPaymentBadgeVariant(paymentStatus: string): 'default' | 'outline' | 'destructive' | 'secondary' {
  if (paymentStatus === 'PAID' || paymentStatus === 'COMPLETED') return 'default';
  if (paymentStatus === 'FAILED') return 'destructive';
  if (paymentStatus === 'REFUNDED') return 'secondary';
  return 'outline';
}

// --- Formatters ---

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

// --- Types ---

type SortField = 'totalAmount' | 'createdAt';
type SortDir = 'asc' | 'desc';

const STATUS_TABS = ['all', 'PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUNDED'] as const;

// --- Component ---

export default function AdminOrdersPage() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const t = useTranslations('admin.orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);   // initial load only → skeleton
  const [isFetching, setIsFetching] = useState(false); // subsequent fetches → opacity

  // Filters
  const initialStatus = searchParams.get('status') || '';
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

  // Debounce search input (300ms — Algolia/shadcn-table recommended)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(0);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  // Sort
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // Row selection (TanStack Table uses index-based RowSelectionState)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // AlertDialog for bulk cancel
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);

  // Sheet for order preview
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null);

  // Stats (KPI cards)
  const [stats, setStats] = useState<OrderStatsDto | null>(null);
  // Pagination
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  const token = session?.accessToken;

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setIsFetching(true);

    try {
      const response = await adminOrdersApi.getAll(
        {
          status: statusFilter as OrderStatus | undefined,
          orderNumber: debouncedSearch || undefined,
          startDate: dateRange?.from ? format(dateRange.from, 'yyyy-MM-dd') : undefined,
          endDate: dateRange?.to ? format(dateRange.to, 'yyyy-MM-dd') : undefined,
        },
        { page, size: pageSize, sort: `${sortField},${sortDir}` },
        token
      );

      if (response.data) {
        setOrders(response.data.content);
        setTotalPages(response.data.totalPages);
        setTotalElements(response.data.totalElements);
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      toast.error(t('fetchFailed'));
      setOrders([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [statusFilter, debouncedSearch, dateRange, page, pageSize, sortField, sortDir, token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Fetch stats on mount
  useEffect(() => {
    if (!token) return;
    adminOrdersApi.getStats('30d', token)
      .then((res) => { if (res.data) setStats(res.data); })
      .catch(() => { /* stats are non-critical */ });
  }, [token]);

  // Clear selection when orders change
  useEffect(() => {
    setRowSelection({});
  }, [orders]);

  const handleStatusChange = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    try {
      await adminOrdersApi.updateStatus(orderId, newStatus, undefined, token);
      const key = newStatus.toLowerCase();
      toast.success(t('statusUpdated', { status: t.has(`status.${key}`) ? t(`status.${key}`) : key }));
      fetchOrders();
    } catch (error) {
      console.error('Failed to update order status:', error);
      // Surface the real backend reason (e.g. "Cannot transition from
      // PROCESSING to DELIVERED") instead of a generic message.
      toast.error(getOrderApiErrorMessage(error, t('statusUpdateFailed')));
    }
  }, [token, t, fetchOrders]);

  const handleCancel = useCallback(async (orderId: string) => {
    try {
      // Dedicated admin cancel endpoint (saga compensation) — NOT
      // updateStatus('CANCELLED'), which the backend always rejects.
      await adminOrdersApi.cancel(orderId, 'Hủy bởi quản trị viên', token);
      toast.success(t('cancelSuccess'));
      fetchOrders();
    } catch (error) {
      console.error('Failed to cancel order:', error);
      toast.error(getOrderApiErrorMessage(error, t('cancelFailed')));
    }
  }, [token, t, fetchOrders]);

  // Derive selected orders (with status) from TanStack row selection state
  const selectedOrders = useMemo(() => {
    return Object.keys(rowSelection)
      .filter((key) => rowSelection[key])
      .map((index) => orders[Number(index)])
      .filter(Boolean) as Order[];
  }, [rowSelection, orders]);

  const selectedOrderIds = useMemo(
    () => selectedOrders.map((o) => o.id),
    [selectedOrders]
  );
  const selectedCount = selectedOrderIds.length;

  // Columns definition (memoized)
  const columns = useMemo(
    () =>
      getOrdersColumns({
        t: (key, values) => t(key as any, values as any),
        tHas: (key) => t.has(key),
        onPreview: (order) => setPreviewOrder(order),
        onStatusChange: handleStatusChange,
        onCancel: handleCancel,
      }),
    [t, handleStatusChange, handleCancel]
  );

  // Failure-proof bulk: a forward action is offered ONLY when every selected
  // order shares the same valid next status (mirrors backend transition map).
  const bulkTarget = useMemo(
    () => commonNextStatus(selectedOrders.map((o) => o.status as OrderStatus)),
    [selectedOrders]
  );
  const bulkCancellableCount = useMemo(
    () => selectedOrders.filter((o) => canCancel(o.status as OrderStatus)).length,
    [selectedOrders]
  );

  const handleBulkAdvance = async () => {
    if (!bulkTarget || selectedOrders.length === 0) return;
    setIsBulkUpdating(true);
    let ok = 0;
    let firstError = '';
    for (const o of selectedOrders) {
      try {
        await adminOrdersApi.updateStatus(o.id, bulkTarget, undefined, token);
        ok++;
      } catch (error) {
        if (!firstError) firstError = getOrderApiErrorMessage(error, '');
      }
    }
    const fail = selectedOrders.length - ok;
    if (ok > 0) {
      const k = bulkTarget.toLowerCase();
      toast.success(t('bulkStatusUpdated', { count: ok, status: t.has(`status.${k}`) ? t(`status.${k}`) : k }));
    }
    if (fail > 0) {
      toast.error(firstError
        ? t('bulkStatusPartial', { count: fail, reason: firstError })
        : t('bulkStatusFailed', { count: fail }));
    }
    setIsBulkUpdating(false);
    setRowSelection({});
    fetchOrders();
  };

  const handleBulkCancel = async () => {
    const cancellable = selectedOrders.filter((o) => canCancel(o.status as OrderStatus));
    if (cancellable.length === 0) {
      setBulkCancelOpen(false);
      return;
    }
    setIsBulkUpdating(true);
    let ok = 0;
    let firstError = '';
    for (const o of cancellable) {
      try {
        await adminOrdersApi.cancel(o.id, 'Hủy hàng loạt bởi quản trị viên', token);
        ok++;
      } catch (error) {
        if (!firstError) firstError = getOrderApiErrorMessage(error, '');
      }
    }
    const skipped = selectedOrders.length - cancellable.length;
    const fail = cancellable.length - ok;
    if (ok > 0) toast.success(t('bulkCancelResult', { ok, skip: skipped }));
    if (fail > 0) {
      toast.error(firstError
        ? t('bulkStatusPartial', { count: fail, reason: firstError })
        : t('bulkStatusFailed', { count: fail }));
    }
    setIsBulkUpdating(false);
    setBulkCancelOpen(false);
    setRowSelection({});
    fetchOrders();
  };

  // --- Orders toolbar ---
  const ordersToolbar = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('search.placeholder')}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="h-8 pl-9 text-sm"
        />
      </div>

      {/* Date Range Picker */}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'w-full sm:w-[260px] justify-start text-left font-normal h-8',
              !dateRange && 'text-muted-foreground'
            )}
          >
            <CalendarIcon className="h-4 w-4" />
            {dateRange?.from ? (
              dateRange.to ? (
                <>
                  {format(dateRange.from, 'dd/MM/yyyy')} –{' '}
                  {format(dateRange.to, 'dd/MM/yyyy')}
                </>
              ) : (
                format(dateRange.from, 'dd/MM/yyyy')
              )
            ) : (
              <span>{t('filter.dateRange')}</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={dateRange?.from}
            selected={dateRange}
            onSelect={(range) => {
              setDateRange(range);
              setPage(0);
            }}
            numberOfMonths={2}
          />
          {dateRange && (
            <div className="border-t p-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => {
                  setDateRange(undefined);
                  setPage(0);
                }}
              >
                {t('filter.clearDate')}
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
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
              <Skeleton className="h-9 w-24" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 px-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-32 mt-1" />
                </CardHeader>
                <CardFooter>
                  <Skeleton className="h-4 w-40" />
                </CardFooter>
              </Card>
            ))}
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
                  <BreadcrumbPage>{t('breadcrumb.orders')}</BreadcrumbPage>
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
            <div className="flex items-center gap-2">
            </div>
          </div>

          {/* KPI Stats Cards */}
          {stats ? (
            <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
              {([
                {
                  nameKey: 'totalOrders',
                  value: new Intl.NumberFormat('vi-VN').format(stats.totalOrders),
                  change: stats.ordersChange,
                  descKey: 'totalOrdersDesc',
                },
                {
                  nameKey: 'totalRevenue',
                  value: new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(stats.totalRevenue),
                  change: stats.revenueChange,
                  descKey: 'totalRevenueDesc',
                },
                {
                  nameKey: 'pendingOrders',
                  value: new Intl.NumberFormat('vi-VN').format(stats.pendingOrders),
                  change: null,
                  descKey: 'pendingOrdersDesc',
                },
                {
                  nameKey: 'averageOrderValue',
                  value: new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(stats.averageOrderValue),
                  change: stats.aovChange,
                  descKey: 'averageOrderValueDesc',
                },
              ] as const).map((card) => {
                const isPositive = card.change != null && card.change >= 0;
                const TrendIcon = isPositive ? TrendingUp : TrendingDown;

                return (
                  <Card key={card.nameKey} className="@container/card">
                    <CardHeader>
                      <CardDescription>{t(`stats.${card.nameKey}`)}</CardDescription>
                      <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                        {card.value}
                      </CardTitle>
                      {card.change != null && (
                        <CardAction>
                          <Badge variant="outline">
                            <TrendIcon className="h-3 w-3" />
                            {isPositive ? '+' : ''}{card.change}%
                          </Badge>
                        </CardAction>
                      )}
                    </CardHeader>
                    <CardFooter className="flex-col items-start gap-1.5 text-sm">
                      {card.change != null && (
                        <div className="line-clamp-1 flex gap-2 font-medium">
                          {isPositive
                            ? t('stats.trendUp', { value: `${card.change}%` })
                            : t('stats.trendDown', { value: `${Math.abs(card.change)}%` })}
                          <TrendIcon className="size-4" />
                        </div>
                      )}
                      <div className="text-muted-foreground">
                        {t(`stats.${card.descKey}`)}
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 px-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-8 w-32 mt-1" />
                  </CardHeader>
                  <CardFooter>
                    <Skeleton className="h-4 w-40" />
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}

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
                  const label = t.has(`filter.${labelKey}`) ? t(`filter.${labelKey}`) : labelKey;
                  return (
                    <TabsTrigger key={tab} value={tab}>
                      {label}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          </div>

          {/* Orders Table */}
          <div className={cn('px-4 lg:px-6 transition-opacity', isFetching && 'opacity-50 pointer-events-none')}>
            <AdminDataTable
              columns={columns}
              data={orders}
              isLoading={false}
              pageIndex={page}
              pageSize={pageSize}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
              rowSelection={rowSelection}
              onRowSelectionChange={setRowSelection}
              enableRowSelection
              toolbar={ordersToolbar}
              emptyIcon={<ShoppingCart className="mx-auto h-12 w-12 text-muted-foreground/50" />}
              emptyTitle={t('table.noOrders')}
              t={{
                showing: t('pagination.rowsSelected', { selected: '{count}', total: '{total}' }),
                empty: t('table.noOrders'),
                columns: t('table.columns'),
                selectedCount: t('pagination.rowsSelected', { selected: '{count}', total: '{total}' }),
                rowsPerPage: t('pagination.rowsPerPage'),
                pageOf: t('pagination.pageOf', { current: '{current}', total: '{total}' }),
              }}
            />
          </div>
        </div>
      </div>

      {/* --- Bulk Actions Floating Bar --- */}
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg border bg-background px-6 py-3 shadow-lg"
          >
            <span className="text-sm font-medium">
              {t('selection.count', { selected: selectedCount, total: orders.length })}
            </span>
            <Separator orientation="vertical" className="h-6" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={isBulkUpdating}>
                  {t('selection.changeStatus')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {/* Only the next status valid for EVERY selected order is
                    offered. Mixed/terminal selections get a disabled reason
                    instead of doomed options that 400 on the backend. */}
                {bulkTarget ? (
                  <DropdownMenuItem onClick={handleBulkAdvance}>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    {t('selection.advanceTo', {
                      status: t.has(`status.${bulkTarget.toLowerCase()}`)
                        ? t(`status.${bulkTarget.toLowerCase()}`)
                        : bulkTarget,
                    })}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem disabled>
                    {t('selection.noCommonTransition')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  disabled={bulkCancellableCount === 0}
                  onClick={() => setBulkCancelOpen(true)}
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  {t('actions.cancelOrder')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setRowSelection({})}
            >
              <X className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AlertDialog — Bulk cancel confirmation */}
      <AlertDialog open={bulkCancelOpen} onOpenChange={setBulkCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('bulkCancel.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('bulkCancel.description', { count: selectedCount })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('bulkCancel.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={handleBulkCancel}
            >
              {t('bulkCancel.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sheet — Order quick preview */}
      <Sheet open={!!previewOrder} onOpenChange={(open) => { if (!open) setPreviewOrder(null); }}>
        <SheetContent className="sm:max-w-md overflow-y-auto">
          {previewOrder && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  {previewOrder.orderNumber}
                  <Badge
                    variant={getStatusBadgeVariant(previewOrder.status)}
                    className={statusBadgeClass[previewOrder.status] || ''}
                  >
                    {(() => {
                      const Icon = statusIconMap[previewOrder.status] || Clock;
                      return <Icon className="h-3 w-3" />;
                    })()}
                    {(() => {
                      const k = previewOrder.status.toLowerCase();
                      return t.has(`status.${k}`) ? t(`status.${k}`) : k;
                    })()}
                  </Badge>
                </SheetTitle>
                <SheetDescription>
                  {t('preview.created', { date: formatDate(previewOrder.createdAt) })}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-4 px-4 py-4">
                {/* Customer */}
                <div>
                  <h4 className="text-sm font-medium mb-1">{t('preview.customer')}</h4>
                  <p className="text-sm">{previewOrder.shippingAddress?.fullName}</p>
                  {previewOrder.shippingAddress && (
                    <p className="text-sm text-muted-foreground">
                      {[
                        previewOrder.shippingAddress.street,
                        previewOrder.shippingAddress.ward,
                        previewOrder.shippingAddress.district,
                        previewOrder.shippingAddress.province,
                      ].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>

                <Separator />

                {/* Items */}
                <div>
                  <h4 className="text-sm font-medium mb-2">{t('preview.items')}</h4>
                  <div className="space-y-2">
                    {previewOrder.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <div className="flex-1 min-w-0">
                          <p className="truncate">{item.productName}</p>
                          <p className="text-muted-foreground">x{item.quantity}</p>
                        </div>
                        <span className="font-medium tabular-nums ml-4">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Price breakdown */}
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('preview.subtotal')}</span>
                    <span className="tabular-nums">{formatCurrency(previewOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('preview.shipping')}</span>
                    <span className="tabular-nums">{formatCurrency(previewOrder.shippingCost)}</span>
                  </div>
                  {previewOrder.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('preview.discount')}</span>
                      <span className="tabular-nums text-green-600">-{formatCurrency(previewOrder.discount)}</span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between font-medium">
                    <span>{t('preview.total')}</span>
                    <span className="tabular-nums">{formatCurrency(previewOrder.total)}</span>
                  </div>
                </div>

                <Separator />

                {/* Payment */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('preview.payment')}</span>
                  <Badge variant={getPaymentBadgeVariant(previewOrder.paymentStatus)}>
                    {t(`paymentStatus.${previewOrder.paymentStatus}` as any) || previewOrder.paymentStatus}
                  </Badge>
                </div>
              </div>

              <SheetFooter>
                <Button asChild className="w-full">
                  <Link href={`/admin/orders/${previewOrder.orderNumber}`}>
                    {t('preview.viewFullDetails')}
                  </Link>
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
