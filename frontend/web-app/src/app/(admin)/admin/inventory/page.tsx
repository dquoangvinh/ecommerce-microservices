'use client';

import { Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { SortingState } from '@tanstack/react-table';
import {
  Search,
  Package,
  CheckCircle,
  TrendingDown,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

// shadcn/ui
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Shared data table
import { AdminDataTable } from '@/components/admin/shared/admin-data-table';

// Inventory components
import {
  StockAdjustmentModal,
  StockMovementSheet,
  getInventoryColumns,
} from '@/components/admin/inventory';

// API & types
import {
  useInventoryList,
  useInventoryStats,
  useAdjustStock,
} from '@/hooks/use-inventory';
import { useProductsByIds } from '@/hooks/use-products';
import type {
  InventoryItem,
  InventoryStatus,
  Product,
  AdjustStockRequest,
} from '@/types';

/* --- Page --- */

const DEFAULTS = {
  page: 0,
  size: 10,
  status: 'all',
  q: '',
  sortBy: 'createdAt',
  sortDir: 'desc' as const,
};

// Module-level constant — stable reference for fallback when products not yet loaded.
// Frozen at runtime so consumers can't mutate the shared instance.
const EMPTY_PRODUCT_MAP: Map<string, Product> = new Map();

// Safe integer parser: returns fallback for NaN, negative, non-finite
function parseIntOr(value: string | null, fallback: number): number {
  if (value === null) return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function InventoryPageSkeleton() {
  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <Skeleton className="h-4 w-48 mb-4" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 mt-2" />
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
        <div className="px-4 lg:px-6 space-y-4">
          <Skeleton className="h-10 w-full" />
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

// Next.js 16: useSearchParams() requires a Suspense boundary.
// The outer component is the Suspense wrapper; the inner one holds all logic.
export default function AdminInventoryPage() {
  return (
    <Suspense fallback={<InventoryPageSkeleton />}>
      <AdminInventoryContent />
    </Suspense>
  );
}

function AdminInventoryContent() {
  const t = useTranslations('admin.inventory');
  const td = useTranslations('admin.inventory.dashboard');

  /* -- URL as source of truth for filter state -- */
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const paramsStr = searchParams.toString();

  const page = parseIntOr(searchParams.get('page'), DEFAULTS.page);
  const pageSize = parseIntOr(searchParams.get('size'), DEFAULTS.size);
  const statusFilter = searchParams.get('status') ?? DEFAULTS.status;
  const debouncedSearch = searchParams.get('q') ?? DEFAULTS.q;
  const sortBy = searchParams.get('sortBy') ?? DEFAULTS.sortBy;
  const sortDirRaw = searchParams.get('sortDir');
  const sortDir: 'asc' | 'desc' = sortDirRaw === 'asc' ? 'asc' : 'desc';

  const updateParams = useCallback(
    (updates: Record<string, string | number | null>) => {
      const next = new URLSearchParams(paramsStr);
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === '' || v === undefined) next.delete(k);
        else next.set(k, String(v));
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, paramsStr, router]
  );

  /* -- Local-only UI state -- */
  const [searchInput, setSearchInput] = useState(debouncedSearch);
  const [adjustmentItem, setAdjustmentItem] = useState<InventoryItem | null>(null);
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [showHistorySheet, setShowHistorySheet] = useState(false);

  /* -- Sync searchInput <- URL when URL changes externally (back/forward button) -- */
  useEffect(() => {
    setSearchInput((prev) => (prev === debouncedSearch ? prev : debouncedSearch));
  }, [debouncedSearch]);

  /* -- Debounce searchInput -> URL -- */
  useEffect(() => {
    if (searchInput === debouncedSearch) return;
    const id = setTimeout(() => {
      updateParams({ q: searchInput || null, page: null });
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput, debouncedSearch, updateParams]);

  /* -- Setters backed by URL -- */
  const setPage = useCallback(
    (p: number) => updateParams({ page: p === DEFAULTS.page ? null : p }),
    [updateParams]
  );
  const setPageSize = useCallback(
    (s: number) => updateParams({ size: s === DEFAULTS.size ? null : s, page: null }),
    [updateParams]
  );
  const setStatusFilter = useCallback(
    (s: string) => updateParams({ status: s === DEFAULTS.status ? null : s, page: null }),
    [updateParams]
  );

  /* -- Server state via TanStack Query -- */
  const listParams = {
    search: debouncedSearch || undefined,
    status: statusFilter !== 'all' ? (statusFilter as InventoryStatus) : undefined,
    page,
    size: pageSize,
    sortBy,
    sortDir,
  };
  const listQuery = useInventoryList(listParams);
  const statsQuery = useInventoryStats();
  const adjustStockMutation = useAdjustStock();

  const items = useMemo(() => listQuery.data?.content ?? [], [listQuery.data]);
  const totalPages = listQuery.data?.totalPages ?? 0;
  const totalElements = listQuery.data?.totalElements ?? 0;
  const stats = statsQuery.data ?? null;
  const isLoading = listQuery.isFetching;
  const isFirstLoad = listQuery.isPending;

  useEffect(() => {
    if (listQuery.error) {
      console.error('Failed to fetch inventory:', listQuery.error);
      toast.error('Không thể tải danh sách tồn kho');
    }
  }, [listQuery.error]);

  /* -- Product enrichment via TanStack Query (batched, cached, dedup'd) -- */
  const productIds = useMemo(
    () => [...new Set(items.map((i) => i.productId))],
    [items]
  );
  const productsQuery = useProductsByIds(productIds);
  const productMap = productsQuery.data?.map ?? EMPTY_PRODUCT_MAP;

  /* -- Handlers -- */
  const handleAdjustStock = useCallback(
    async (data: AdjustStockRequest) => {
      try {
        await adjustStockMutation.mutateAsync(data);
        toast.success(t('toast.stockAdjusted'));
      } catch (error) {
        console.error('Adjust stock error:', error);
        toast.error(t('toast.stockAdjustFailed'));
        throw error;
      }
    },
    [adjustStockMutation, t]
  );

  const handleCopy = useCallback(
    (text: string) => {
      navigator.clipboard.writeText(text).then(() => {
        toast.success(t('toast.copied'));
      });
    },
    [t]
  );

  const handleOpenAdjustment = useCallback((item: InventoryItem) => {
    setAdjustmentItem(item);
    setShowAdjustmentModal(true);
  }, []);

  const handleOpenHistory = useCallback((item: InventoryItem) => {
    setHistoryItem(item);
    setShowHistorySheet(true);
  }, []);

  /* -- Server-side sorting via column headers -- */
  const handleSortingChange = useCallback(
    (sorting: SortingState) => {
      if (sorting.length > 0) {
        updateParams({
          sortBy: sorting[0].id,
          sortDir: sorting[0].desc ? 'desc' : 'asc',
          page: null,
        });
      } else {
        updateParams({ sortBy: null, sortDir: null, page: null });
      }
    },
    [updateParams]
  );

  /* -- Columns (memoized) -- */
  const columns = useMemo(
    () =>
      getInventoryColumns({
        t: (key: string) => t(key as Parameters<typeof t>[0]),
        onAdjustStock: handleOpenAdjustment,
        onShowHistory: handleOpenHistory,
        productMap,
        onCopy: handleCopy,
      }),
    [t, handleOpenAdjustment, handleOpenHistory, productMap, handleCopy]
  );

  /* -- Stats helpers -- */
  const statsTotal = stats
    ? stats.outOfStockCount + stats.lowStockCount + stats.inStockCount
    : 0;
  const healthyPct = statsTotal > 0
    ? Math.round((stats!.inStockCount / statsTotal) * 100)
    : 0;

  /* -- Toolbar -- */
  const toolbar = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-[220px]">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            name="inventory-search"
            autoComplete="off"
            spellCheck={false}
            aria-label={t('toolbar.searchPlaceholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('toolbar.searchPlaceholder')}
            className="h-8 pl-9 text-sm"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={setStatusFilter}
        >
          <SelectTrigger className="h-8 w-full text-sm sm:w-[220px]">
            <SelectValue placeholder={t('toolbar.statusPlaceholder')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('statusTabs.all')}</SelectItem>
            <SelectItem value="IN_STOCK">{t('status.IN_STOCK')}</SelectItem>
            <SelectItem value="LOW_STOCK">{t('status.LOW_STOCK')}</SelectItem>
            <SelectItem value="OUT_OF_STOCK">{t('status.OUT_OF_STOCK')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  /* -- Loading skeleton -- */
  if (isFirstLoad) {
    return <InventoryPageSkeleton />;
  }

  /* -- Render -- */
  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-1 flex-col gap-4 py-4 md:gap-6 md:py-6">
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
                <BreadcrumbPage>{t('breadcrumb.inventory')}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Title */}
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
          </div>
        </div>

        {/* SectionCards — shadcn v4 pattern */}
        {stats && (
          <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
            <Card className="@container/card">
              <CardHeader>
                <CardDescription>{td('totalItems')}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                  {statsTotal.toLocaleString('vi-VN')}
                </CardTitle>
                <CardAction>
                  <Badge variant="outline">
                    <Package className="h-3 w-3" />
                    SKU
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardFooter className="flex-col items-start gap-1.5 text-sm">
                <div className="line-clamp-1 flex gap-2 font-medium">
                  {healthyPct}% {td('inStock').toLowerCase()}
                  <CheckCircle className="size-4 text-green-600" />
                </div>
                <div className="text-muted-foreground">
                  {td('healthDesc')}
                </div>
              </CardFooter>
            </Card>

            <Card className="@container/card">
              <CardHeader>
                <CardDescription>{td('inStock')}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                  {stats.inStockCount.toLocaleString('vi-VN')}
                </CardTitle>
                <CardAction>
                  <Badge variant="outline" className="text-green-600">
                    <CheckCircle className="h-3 w-3" />
                    {healthyPct}%
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardFooter className="flex-col items-start gap-1.5 text-sm">
                <div className="line-clamp-1 flex gap-2 font-medium">
                  {td('inStockDesc', { percent: healthyPct })}
                </div>
                <div className="text-muted-foreground">
                  {td('distributionDesc')}
                </div>
              </CardFooter>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              aria-label={td('lowStock')}
              className="@container/card cursor-pointer transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setStatusFilter('LOW_STOCK')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setStatusFilter('LOW_STOCK');
                }
              }}
            >
              <CardHeader>
                <CardDescription>{td('lowStock')}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                  {stats.lowStockCount.toLocaleString('vi-VN')}
                </CardTitle>
                <CardAction>
                  <Badge variant="outline" className="text-yellow-600">
                    <TrendingDown className="h-3 w-3" />
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardFooter className="flex-col items-start gap-1.5 text-sm">
                <div className="line-clamp-1 flex gap-2 font-medium">
                  {td('lowStockDesc')}
                  <TrendingDown className="size-4 text-yellow-600" />
                </div>
                <div className="text-muted-foreground">
                  {td('lowStockLabel')}
                </div>
              </CardFooter>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              aria-label={td('outOfStock')}
              className="@container/card cursor-pointer transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setStatusFilter('OUT_OF_STOCK')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setStatusFilter('OUT_OF_STOCK');
                }
              }}
            >
              <CardHeader>
                <CardDescription>{td('outOfStock')}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                  {stats.outOfStockCount.toLocaleString('vi-VN')}
                </CardTitle>
                <CardAction>
                  <Badge variant="outline" className="text-destructive">
                    <AlertTriangle className="h-3 w-3" />
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardFooter className="flex-col items-start gap-1.5 text-sm">
                <div className="line-clamp-1 flex gap-2 font-medium">
                  {td('outOfStockDesc')}
                  <AlertTriangle className="size-4 text-destructive" />
                </div>
                <div className="text-muted-foreground">
                  {td('outOfStockLabel')}
                </div>
              </CardFooter>
            </Card>
          </div>
        )}

        {/* Data Table */}
        <div className="px-4 lg:px-6">
          <AdminDataTable
            columns={columns}
            data={items}
            isLoading={false}
            pageIndex={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            manualSorting
            onSortingChange={handleSortingChange}
            toolbar={toolbar}
            emptyIcon={<Package className="h-10 w-10 text-muted-foreground/40" />}
            emptyTitle={t('table.empty')}
            t={{
              showing: t('pagination.showing', { count: '{count}', total: '{total}' }),
              empty: t('table.empty'),
              columns: t('pagination.columns' as Parameters<typeof t>[0]),
              rowsPerPage: t('pagination.rowsPerPage'),
              pageOf: t('pagination.pageOf', { current: '{current}', total: '{total}' }),
            }}
            className={isLoading && !isFirstLoad ? 'pointer-events-none opacity-60' : ''}
          />
        </div>
      </div>

      {/* StockAdjustmentModal */}
      <StockAdjustmentModal
        item={adjustmentItem}
        open={showAdjustmentModal}
        onOpenChange={setShowAdjustmentModal}
        onConfirm={handleAdjustStock}
        mode="adjust"
      />

      {/* Stock movement history sheet */}
      <StockMovementSheet
        item={historyItem}
        open={showHistorySheet}
        onOpenChange={setShowHistorySheet}
      />
    </div>
  );
}
