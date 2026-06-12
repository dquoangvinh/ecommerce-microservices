'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { Package, Search, RefreshCw, ShoppingCart, Star } from 'lucide-react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ReviewForm } from '@/components/product/product-reviews';
import { cn, formatCurrency } from '@/lib/utils';
import type { Order, OrderStatus } from '@/types';

/* ─── Tab definitions ─── */

type TabKey = 'all' | 'waitingPayment' | 'processing' | 'shipping' | 'delivered' | 'cancelled';

const TAB_STATUS_MAP: Record<TabKey, OrderStatus[] | null> = {
  all: null,
  waitingPayment: ['PENDING', 'PAYMENT_PENDING'],
  processing: ['PAID', 'INVENTORY_RESERVED', 'PROCESSING'],
  shipping: ['SHIPPED'],
  delivered: ['DELIVERED', 'COMPLETED'],
  cancelled: ['CANCELLED', 'REFUND_PENDING', 'REFUNDED', 'FAILED'],
};

const TAB_KEYS: TabKey[] = ['all', 'waitingPayment', 'processing', 'shipping', 'delivered', 'cancelled'];

/* ─── Status color helper ─── */

function getStatusColor(status: OrderStatus): string {
  switch (status) {
    case 'DELIVERED':
    case 'COMPLETED':
    case 'PAID':
      return 'text-green-600';
    case 'SHIPPED':
    case 'PROCESSING':
    case 'INVENTORY_RESERVED':
      return 'text-blue-600';
    case 'CANCELLED':
    case 'FAILED':
      return 'text-muted-foreground';
    case 'REFUND_PENDING':
    case 'REFUNDED':
      return 'text-orange-600';
    default:
      return 'text-yellow-600';
  }
}

/* ─── Page component ─── */

export default function OrdersPage() {
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const t = useTranslations('orders');

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push('/api/signin?callbackUrl=/orders');
      return;
    }
    if (authStatus === 'authenticated') {
      fetchOrders();
    }
  }, [authStatus, router]);

  const fetchOrders = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/orders?size=50&sort=createdAt,desc');
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message || t('error'));
        return;
      }
      const orderData = result.data?.content || result.data || [];
      setOrders(Array.isArray(orderData) ? orderData : []);
    } catch {
      setError(t('error'));
    } finally {
      setIsLoading(false);
    }
  };

  /* ─── Filtering ─── */

  const filteredOrders = useMemo(() => {
    let result = orders;

    // Tab filter
    const statuses = TAB_STATUS_MAP[activeTab];
    if (statuses) {
      result = result.filter((o) => statuses.includes(o.status));
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (o) =>
          o.orderNumber?.toLowerCase().includes(q) ||
          o.items?.some((item) => item.productName?.toLowerCase().includes(q))
      );
    }

    return result;
  }, [orders, activeTab, searchQuery]);

  const handleSearch = () => {
    setSearchQuery(searchInput);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  /* ─── Loading state ─── */

  if (authStatus === 'loading' || isLoading) {
    return (
      <>
        <Skeleton className="h-7 w-48 mb-4" />
        <div className="rounded-lg border bg-card">
          <div className="flex border-b p-1">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-10 flex-1 mx-1" />
            ))}
          </div>
          <div className="p-4 border-b">
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="divide-y">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 space-y-3">
                <Skeleton className="h-4 w-24" />
                <div className="flex gap-3">
                  <Skeleton className="h-20 w-20 rounded" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="flex justify-between pt-3 border-t">
                  <Skeleton className="h-5 w-32" />
                  <div className="flex gap-2">
                    <Skeleton className="h-8 w-20" />
                    <Skeleton className="h-8 w-24" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </>
    );
  }

  /* ─── Error state ─── */

  if (error) {
    return (
      <div className="py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
          <Package className="h-8 w-8 text-red-600" />
        </div>
        <p className="text-muted-foreground mb-4">{error}</p>
        <Button onClick={fetchOrders} variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          {t('retry')}
        </Button>
      </div>
    );
  }

  /* ─── Main render ─── */

  return (
    <div data-testid="orders-page">
      {/* Breadcrumb */}
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Trang chủ</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <span className="text-foreground font-medium">{t('breadcrumb')}</span>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="text-xl font-medium mb-4">{t('title')}</h1>

      <div className="rounded-lg border bg-card">
        {/* Tab bar */}
        <div className="flex border-b overflow-x-auto">
          {TAB_KEYS.map((key) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={cn(
                'flex-1 min-w-0 whitespace-nowrap py-3 px-2 text-sm font-medium transition-colors text-center',
                activeTab === key
                  ? 'text-primary border-b-2 border-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </div>

        {/* Search bar */}
        <div className="p-4 border-b">
          <div className="flex items-center gap-0 rounded-md border bg-background">
            <div className="flex items-center pl-3">
              <Search className="h-4 w-4 text-muted-foreground" />
            </div>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t('searchPlaceholder')}
              className="flex-1 bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground"
            />
            <button
              onClick={handleSearch}
              className="shrink-0 border-l px-4 py-2.5 text-sm font-medium text-primary hover:bg-muted/50 transition-colors"
            >
              {t('searchButton')}
            </button>
          </div>
        </div>

        {/* Order list */}
        <div data-testid="orders-list">
          {filteredOrders.length === 0 ? (
            /* Empty state */
            <div className="py-16 text-center">
              <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center">
                <Package className="h-16 w-16 text-muted-foreground/40" />
              </div>
              <p className="text-muted-foreground mb-4">
                {activeTab === 'all' ? t('empty') : t('emptyInTab')}
              </p>
              {activeTab === 'all' && orders.length === 0 && (
                <Link href="/products">
                  <Button>{t('shopNow')}</Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {filteredOrders.map((order) => (
                <OrderCard key={order.id} order={order} t={t} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Order Card subcomponent ─── */

function OrderCard({
  order,
  t,
}: {
  order: Order;
  t: ReturnType<typeof useTranslations<'orders'>>;
}) {
  const statusLabel = t(`status.${order.status}` as Parameters<typeof t>[0]);
  const statusColor = getStatusColor(order.status);
  const [reviewProductId, setReviewProductId] = useState<string | null>(null);
  const [reviewedProducts, setReviewedProducts] = useState<Set<string>>(new Set());
  const canReview = order.status === 'COMPLETED' || order.status === 'DELIVERED';

  const handleReviewSuccess = (productId: string) => {
    setReviewProductId(null);
    setReviewedProducts((prev) => new Set(prev).add(productId));
  };

  return (
    <div data-testid="order-item" data-order-id={order.id} className="p-4">
      {/* Status */}
      <div className={cn('text-sm font-medium mb-3', statusColor)}>
        <span>{statusLabel}</span>
      </div>

      {/* Product items */}
      <div className="space-y-3">
        {order.items.map((item) => (
          <div key={item.id} className="flex items-start gap-3">
            {/* Product image (clickable to PDP via /by-id redirect) */}
            <Link
              href={`/products/by-id/${item.productId}`}
              aria-label={item.productName}
              className="relative h-20 w-20 shrink-0 overflow-hidden rounded border bg-muted block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.productImage ? (
                <Image
                  src={item.productImage}
                  alt={item.productName}
                  fill
                  className="object-cover"
                  sizes="80px"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <ShoppingCart className="h-6 w-6 text-muted-foreground/50" />
                </div>
              )}
              <span className="absolute bottom-0 right-0 bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                x{item.quantity}
              </span>
            </Link>

            {/* Product info + review button */}
            <div className="flex flex-1 items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <Link
                  href={`/products/by-id/${item.productId}`}
                  className="text-sm line-clamp-2 leading-snug hover:text-primary hover:underline"
                >
                  {item.productName}
                </Link>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm">
                  {formatCurrency(item.price, 'VND', 'vi-VN')}
                </span>
                {canReview && (
                  reviewedProducts.has(item.productId) ? (
                    <span className="text-xs text-green-600 font-medium">Đã đánh giá</span>
                  ) : (
                    <Dialog
                      open={reviewProductId === item.productId}
                      onOpenChange={(open) => setReviewProductId(open ? item.productId : null)}
                    >
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="text-xs h-7 px-2">
                          <Star className="mr-1 h-3 w-3" />
                          Đánh giá
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[500px]">
                        <DialogHeader>
                          <DialogTitle>Đánh giá sản phẩm</DialogTitle>
                          <DialogDescription>{item.productName}</DialogDescription>
                        </DialogHeader>
                        <ReviewForm
                          productId={item.productId}
                          onSuccess={() => handleReviewSuccess(item.productId)}
                          onCancel={() => setReviewProductId(null)}
                        />
                      </DialogContent>
                    </Dialog>
                  )
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer: total + action buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3 pt-3 border-t">
        <div className="text-sm">
          {t('totalPrice')}{' '}
          <span className="font-semibold text-red-500">
            {formatCurrency(order.total, 'VND', 'vi-VN')}
          </span>
        </div>
        <div className="flex gap-2">
          <Link href="/products">
            <Button variant="outline" size="sm" className="text-xs">
              {t('buyAgain')}
            </Button>
          </Link>
          <Link href={`/orders/${order.id}`}>
            <Button variant="outline" size="sm" className="text-xs">
              {t('viewDetail')}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
