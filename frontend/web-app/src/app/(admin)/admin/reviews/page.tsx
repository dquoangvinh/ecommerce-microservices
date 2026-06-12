'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { RowSelectionState } from '@tanstack/react-table';
import {
  Search, Check, X, Loader2, Star,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

import { AdminDataTable } from '@/components/admin/shared/admin-data-table';
import { getReviewsColumns } from '@/components/admin/reviews/reviews-columns';
import { adminReviewsApi, type AdminReview, type AdminReviewStats } from '@/lib/api/admin-reviews';

export default function AdminReviewsPage() {
  const { data: session } = useSession();
  const t = useTranslations('admin.reviews');

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Pagination
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Data
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [stats, setStats] = useState<AdminReviewStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);

  // Selection (TanStack Table format)
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // Dialogs
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const token = session?.accessToken;

  // Debounce search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(0);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchInput]);

  // Fetch reviews
  const fetchReviews = useCallback(async () => {
    if (!token) return;
    setIsFetching(true);
    try {
      const res = await adminReviewsApi.getAll(
        {
          status: statusFilter || undefined,
          keyword: debouncedSearch || undefined,
        },
        { page, size: pageSize, sort: 'createdAt,desc' },
        token
      );
      const data = res.data;
      setReviews(data.content);
      setTotalPages(data.totalPages);
      setTotalElements(data.totalElements);
    } catch {
      toast.error(t('fetchFailed'));
    } finally {
      setIsFetching(false);
      setIsLoading(false);
    }
  }, [token, statusFilter, debouncedSearch, page, pageSize, t]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await adminReviewsApi.getStats(token);
      setStats(res.data);
    } catch { /* ignore */ }
  }, [token]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);
  useEffect(() => { fetchStats(); }, [fetchStats]);

  // Actions
  const handleApprove = useCallback(async (id: string) => {
    if (!token) return;
    try {
      await adminReviewsApi.approve(id, token);
      toast.success(t('approved'));
      fetchReviews();
      fetchStats();
    } catch {
      toast.error(t('actionFailed'));
    }
  }, [token, t, fetchReviews, fetchStats]);

  const handleReject = useCallback(async (id: string) => {
    if (!token) return;
    try {
      await adminReviewsApi.reject(id, token);
      toast.success(t('rejected'));
      fetchReviews();
      fetchStats();
    } catch {
      toast.error(t('actionFailed'));
    }
  }, [token, t, fetchReviews, fetchStats]);

  const handleDelete = async () => {
    if (!token || !deleteTarget) return;
    try {
      await adminReviewsApi.delete(deleteTarget, token);
      toast.success(t('deleted'));
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
      fetchReviews();
      fetchStats();
    } catch {
      toast.error(t('actionFailed'));
    }
  };

  const handleDeleteRequest = useCallback((id: string) => {
    setDeleteTarget(id);
    setDeleteDialogOpen(true);
  }, []);

  // Derive selected IDs from TanStack row selection state
  const selectedIds = useMemo(() => {
    return Object.keys(rowSelection)
      .filter((key) => rowSelection[key])
      .map((idx) => reviews[Number(idx)]?.id)
      .filter(Boolean);
  }, [rowSelection, reviews]);

  const handleBulkApprove = async () => {
    if (!token) return;
    setIsBulkUpdating(true);
    try {
      for (const id of selectedIds) {
        await adminReviewsApi.approve(id, token);
      }
      toast.success(t('bulkApproved', { count: selectedIds.length }));
      setRowSelection({});
      fetchReviews();
      fetchStats();
    } catch {
      toast.error(t('actionFailed'));
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleBulkReject = async () => {
    if (!token) return;
    setIsBulkUpdating(true);
    try {
      for (const id of selectedIds) {
        await adminReviewsApi.reject(id, token);
      }
      toast.success(t('bulkRejected', { count: selectedIds.length }));
      setRowSelection({});
      fetchReviews();
      fetchStats();
    } catch {
      toast.error(t('actionFailed'));
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Columns (memoized)
  const columns = useMemo(
    () => getReviewsColumns({
      onApprove: handleApprove,
      onReject: handleReject,
      onDelete: handleDeleteRequest,
      t,
    }),
    [handleApprove, handleReject, handleDeleteRequest, t]
  );

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-4 py-4 md:py-6 px-4 lg:px-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 py-4 md:py-6 px-4 lg:px-6 @container/main">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/admin/dashboard">{t('breadcrumb.dashboard')}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{t('breadcrumb.reviews')}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground text-sm">{t('subtitle')}</p>
      </div>

      {/* Status Tabs */}
      <Tabs
        value={statusFilter}
        onValueChange={(v) => { setStatusFilter(v); setPage(0); setRowSelection({}); }}
      >
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="PENDING">
            {t('filter.pending')}
            {stats && stats.pendingReviews > 0 && (
              <Badge variant="secondary" className="ml-1.5 h-5 px-1.5 text-xs">
                {stats.pendingReviews}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="APPROVED">{t('filter.approved')}</TabsTrigger>
          <TabsTrigger value="REJECTED">{t('filter.rejected')}</TabsTrigger>
          <TabsTrigger value="">{t('filter.all')}</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('search.placeholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Bulk actions (outside AdminDataTable) */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 p-3">
          <span className="text-sm font-medium">
            {t('selection.count', { selected: selectedIds.length, total: totalElements })}
          </span>
          <Button size="sm" onClick={handleBulkApprove} disabled={isBulkUpdating}>
            {isBulkUpdating ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
            {t('selection.approveAll')}
          </Button>
          <Button size="sm" variant="outline" onClick={handleBulkReject} disabled={isBulkUpdating}>
            <X className="mr-1 h-4 w-4" />
            {t('selection.rejectAll')}
          </Button>
        </div>
      )}

      {/* Data Table */}
      <div className={isFetching ? 'opacity-50 pointer-events-none' : ''}>
        <AdminDataTable
          columns={columns}
          data={reviews}
          isLoading={false}
          pageIndex={page}
          pageSize={pageSize}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
          enableRowSelection
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          emptyTitle={t('table.noReviews')}
          emptyIcon={<Star className="h-8 w-8 text-muted-foreground" />}
          t={{
            showing: t('pagination.showing', { count: '{count}', total: '{total}' }),
            empty: t('table.noReviews'),
            columns: 'Cột',
            selectedCount: t('selection.count', { selected: '{count}', total: '{total}' }),
            rowsPerPage: t('pagination.rowsPerPage'),
            pageOf: t('pagination.pageOf', { page: '{current}', total: '{total}' }),
          }}
        />
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteDialog.description')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {t('deleteDialog.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
