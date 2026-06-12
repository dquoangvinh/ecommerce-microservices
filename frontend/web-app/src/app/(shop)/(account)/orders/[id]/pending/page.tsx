'use client';

import { Suspense, useEffect, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { Loader2, XCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ordersApi } from '@/lib/api/orders';
import type { OrderStatus } from '@/types';

/**
 * Order Pending page — intermediate "waiting for payment" state.
 *
 * Why this page exists (per VNPay spec + Asian e-commerce consensus:
 * Alibaba/JD/Tiki/Shopee/Coupang/Rakuten/Flipkart):
 *
 *   cart → checkout → pending → (external gateway) → pending → order-detail
 *
 * `/checkout` submit does `router.replace('/orders/[id]/pending?vnpay=...')`
 * so /checkout is evicted from history. When the user clicks the browser
 * back arrow on the VNPay/MoMo page, they land here (not back on /checkout
 * which would re-render slowly and risk duplicate order creation).
 *
 * Responsibilities:
 *   1. On first mount with `?vnpay=<url>`, strip the param from history and
 *      redirect to the external gateway.
 *   2. Poll order status every 3s. When the order reaches a terminal state
 *      (PAID, PROCESSING, CANCELLED, FAILED) redirect to the order detail.
 *   3. Allow the user to cancel — calls order-service cancel endpoint which
 *      releases inventory reservation via the saga.
 */

const TERMINAL_SUCCESS_STATUSES: readonly OrderStatus[] = [
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
];
const TERMINAL_FAILURE_STATUSES: readonly OrderStatus[] = ['CANCELLED', 'FAILED'];

function isSuccess(s: OrderStatus | undefined): boolean {
  return !!s && TERMINAL_SUCCESS_STATUSES.includes(s);
}
function isFailure(s: OrderStatus | undefined): boolean {
  return !!s && TERMINAL_FAILURE_STATUSES.includes(s);
}

function PendingPageSkeleton() {
  return (
    <div className="container mx-auto max-w-xl px-4 py-16">
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 py-12">
          <Skeleton className="h-12 w-12 rounded-full" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-56" />
        </CardContent>
      </Card>
    </div>
  );
}

function OrderPendingContent() {
  const params = useParams<{ id: string }>();
  const orderId = params.id;
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const t = useTranslations('checkout.pending');
  const hasRedirectedRef = useRef(false);

  /* -- Step 1: On first mount, if ?vnpay= present, strip + redirect to gateway -- */
  useEffect(() => {
    if (hasRedirectedRef.current) return;
    const vnpayUrl = searchParams.get('vnpay');
    if (!vnpayUrl) return;

    hasRedirectedRef.current = true;
    // Strip the param so a later back-navigation doesn't re-redirect to the gateway.
    window.history.replaceState(null, '', `/orders/${orderId}/pending`);
    // Navigate to VNPay/MoMo. Using assign (not replace) keeps /pending in history
    // so the browser back arrow on the gateway page returns here.
    window.location.href = vnpayUrl;
  }, [orderId, searchParams]);

  /* -- Step 2: Poll order status while waiting for webhook -- */
  const orderQuery = useQuery({
    queryKey: ['orders', 'pending', orderId],
    queryFn: () => ordersApi.getById(orderId, session!.accessToken!),
    enabled: !!session?.accessToken && !!orderId,
    // 3s polling — aligned with Stripe/Razorpay SDK defaults for payment-waiting
    // screens. Short enough to feel live, long enough not to DDoS the order API.
    refetchInterval: (query) => {
      const status = query.state.data?.data?.status;
      return isSuccess(status) || isFailure(status) ? false : 3000;
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const order = orderQuery.data?.data;
  const status = order?.status;

  /* -- Step 3: On terminal status, redirect to order detail -- */
  useEffect(() => {
    if (isSuccess(status)) {
      router.replace(`/orders/${orderId}`);
    }
  }, [status, orderId, router]);

  /* -- Cancel action -- */
  const cancelMutation = useMutation({
    mutationFn: () => ordersApi.cancel(orderId, 'User cancelled from pending page', session!.accessToken!),
    onSuccess: () => {
      toast.success(t('cancelSuccess'));
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      router.replace(`/orders/${orderId}`);
    },
    onError: (err) => {
      console.error('Cancel order failed:', err);
      toast.error(t('cancelFailed'));
    },
  });

  const handleCancel = () => {
    if (window.confirm(t('cancelConfirm'))) {
      cancelMutation.mutate();
    }
  };

  const handleRetryHome = () => router.replace('/cart');

  /* -- Render states -- */

  if (orderQuery.isPending) {
    return <PendingPageSkeleton />;
  }

  if (!order) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <AlertTriangle className="h-12 w-12 text-destructive" aria-hidden="true" />
            <p>{t('orderNotFound')}</p>
            <Button variant="outline" onClick={handleRetryHome}>{t('backToCart')}</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isFailure(status)) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>{t('failedTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
            <XCircle className="h-12 w-12 text-destructive" aria-hidden="true" />
            <p className="text-muted-foreground">{t('failedDesc', { orderNumber: order.orderNumber ?? '' })}</p>
          </CardContent>
          <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={handleRetryHome}>{t('backToCart')}</Button>
            <Button asChild>
              <a href={`/orders/${orderId}`}>{t('viewOrder')}</a>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // PENDING / PAYMENT_PENDING / INVENTORY_RESERVED — waiting state
  return (
    <div className="container mx-auto max-w-xl px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle>{t('waitingTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 py-8 text-center" aria-live="polite">
          <Loader2 className="h-12 w-12 motion-safe:animate-spin text-primary" aria-hidden="true" />
          <p className="text-muted-foreground">
            {t('waitingDesc', { orderNumber: order.orderNumber ?? '' })}
          </p>
          <p className="text-xs text-muted-foreground">{t('waitingHint')}</p>
        </CardContent>
        <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => orderQuery.refetch()}
            disabled={orderQuery.isFetching}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${orderQuery.isFetching ? 'motion-safe:animate-spin' : ''}`} />
            {t('refresh')}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleCancel}
            disabled={cancelMutation.isPending}
          >
            {cancelMutation.isPending ? t('cancelling') : t('cancel')}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function OrderPendingPage() {
  return (
    <Suspense fallback={<PendingPageSkeleton />}>
      <OrderPendingContent />
    </Suspense>
  );
}
