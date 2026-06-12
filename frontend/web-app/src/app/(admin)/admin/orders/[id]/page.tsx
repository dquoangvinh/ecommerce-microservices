'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn, badgeClasses } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  Loader2,
  Package,
  Truck,
  CheckCircle,
  XCircle,
  Clock,
  DollarSign,
  MapPin,
  Mail,
  Phone,
  User,
  CreditCard,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Order } from '@/types';
import { adminOrdersApi, getOrderApiErrorMessage, type OrderStatus } from '@/lib/api/orders';
import { nextStatus, canCancel, forwardActionKey } from '@/lib/orders/transitions';
import { config } from '@/config';

const statusIconMap: Record<OrderStatus, React.ElementType> = {
  PENDING: Clock,
  CONFIRMED: CheckCircle,
  PROCESSING: Package,
  SHIPPED: Truck,
  DELIVERED: CheckCircle,
  CANCELLED: XCircle,
  REFUNDED: DollarSign,
};

const statusClassMap: Record<OrderStatus, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  CONFIRMED: 'bg-blue-100 text-blue-800',
  PROCESSING: 'bg-indigo-100 text-indigo-800',
  SHIPPED: 'bg-purple-100 text-purple-800',
  DELIVERED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
  REFUNDED: 'bg-gray-100 text-gray-800',
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function OrderDetailPage() {
  const params = useParams();
  const { data: session } = useSession();
  const t = useTranslations('admin.orders');
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const orderId = params.id as string;
  const token = session?.accessToken;

  const fetchOrder = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      // The detail route is reached by order number (ORD-xxxx) from the
      // kebab/row/preview links, but also by UUID from dashboard/user-history.
      // Backend /{orderId} only binds a UUID — route the param accordingly so
      // ORD-xxxx URLs/breadcrumbs keep working without exposing UUIDs.
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId);
      const response = isUuid
        ? await adminOrdersApi.getById(orderId, token)
        : await adminOrdersApi.getByOrderNumber(orderId, token);
      if (response.data) {
        setOrder(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch order:', error);
      toast.error(t('detail.fetchFailed'));
      setOrder(null);
    } finally {
      setIsLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!order) return;
    setIsUpdating(true);
    try {
      await adminOrdersApi.updateStatus(order.id, newStatus, undefined, token);
      const statusKey = newStatus.toLowerCase();
      toast.success(t('statusUpdated', { status: t.has(`status.${statusKey}`) ? t(`status.${statusKey}`) : statusKey }));
      fetchOrder();
    } catch (error) {
      console.error('Failed to update status:', error);
      toast.error(getOrderApiErrorMessage(error, t('statusUpdateFailed')));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancel = async () => {
    if (!order) return;
    setIsUpdating(true);
    try {
      // Dedicated admin cancel endpoint (saga compensation) — NOT
      // updateStatus('CANCELLED'), which the backend always rejects (400).
      await adminOrdersApi.cancel(order.id, 'Hủy bởi quản trị viên', token);
      toast.success(t('cancelSuccess'));
      fetchOrder();
    } catch (error) {
      console.error('Failed to cancel order:', error);
      toast.error(getOrderApiErrorMessage(error, t('cancelFailed')));
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="flex items-center gap-4 px-4 lg:px-6">
            <Skeleton className="h-10 w-10" />
            <div>
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-64 mt-2" />
            </div>
          </div>
          <div className="grid gap-4 px-4 lg:grid-cols-3 lg:px-6">
            <div className="lg:col-span-2 space-y-4">
              <Skeleton className="h-64 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
            </div>
            <div className="space-y-4">
              <Skeleton className="h-36 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
              <Skeleton className="h-36 rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col items-center justify-center py-12">
          <h2 className="text-2xl font-bold">{t('detail.notFound')}</h2>
          <p className="text-muted-foreground mt-2">{t('detail.notFoundDesc')}</p>
          <Link href="/admin/orders" className="mt-4">
            <Button>{t('detail.backToOrders')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const StatusIcon = statusIconMap[order.status as OrderStatus] || Clock;
  const statusKey = order.status.toLowerCase() as 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <Link href="/admin/orders">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight">{order.orderNumber}</h1>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium',
                    statusClassMap[order.status as OrderStatus] || 'bg-gray-100'
                  )}
                >
                  <StatusIcon className="h-4 w-4" />
                  {t(`status.${statusKey}`)}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {t('detail.created', { date: formatDate(order.createdAt) })}
              </p>
            </div>
          </div>

          {/* Actions — single forward step derived from the backend-mirrored
              transition map (no invalid/CONFIRMED options that 500/400). */}
          <div className="flex gap-2">
            {(() => {
              const status = order.status as OrderStatus;
              const next = nextStatus(status);
              const key = forwardActionKey(status);
              if (!next || !key) return null;
              return (
                <Button onClick={() => handleStatusChange(next)} disabled={isUpdating}>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  {t(key)}
                </Button>
              );
            })()}
          </div>
        </div>

        <div className="grid gap-4 px-4 lg:grid-cols-3 lg:px-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Order Items */}
            <Card>
              <CardHeader>
                <CardTitle>{t('detail.orderItems')}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {t('detail.itemsCount', { count: order.items.length })}
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {order.items.map((item, index) => (
                    <div key={index} className="flex gap-4 pb-4 border-b last:border-0 last:pb-0">
                      <div className="relative h-20 w-20 rounded-md overflow-hidden bg-muted flex-shrink-0">
                        <Image
                          src={item.productImage || config.images.productFallback}
                          alt={item.productName}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.productSlug}`}
                          className="font-medium hover:underline line-clamp-1"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-sm text-muted-foreground">SKU: {item.sku}</p>
                        <p className="text-sm">{t('detail.qty', { count: item.quantity })}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium tabular-nums">{formatCurrency(item.price * item.quantity)}</p>
                        <p className="text-sm text-muted-foreground">
                          {t('detail.each', { price: formatCurrency(item.price) })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <hr className="border-border my-4" />

                {/* Order Summary */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>{t('detail.subtotal')}</span>
                    <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>{t('detail.shipping')}</span>
                    <span className="tabular-nums">{formatCurrency(order.shippingCost)}</span>
                  </div>
                  {order.discount > 0 && (
                    <div className="flex justify-between text-sm text-green-600">
                      <span>{t('detail.discount')}</span>
                      <span className="tabular-nums">-{formatCurrency(order.discount)}</span>
                    </div>
                  )}
                  <hr className="border-border" />
                  <div className="flex justify-between font-medium text-lg">
                    <span>{t('detail.total')}</span>
                    <span className="tabular-nums">{formatCurrency(order.total)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Notes */}
            <Card>
              <CardHeader>
                <CardTitle>{t('detail.notes')}</CardTitle>
              </CardHeader>
              <CardContent>
                {order.notes ? (
                  <p className="text-sm">{order.notes}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('detail.noNotes')}</p>
                )}
              </CardContent>
            </Card>

          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Customer Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  {t('detail.customer')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{order.userEmail}</span>
                </div>
              </CardContent>
            </Card>

            {/* Shipping Address */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  {t('detail.shippingAddress')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium">{order.shippingAddress?.fullName}</p>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  {order.shippingAddress?.phone}
                </div>
                <p>{order.shippingAddress?.address}</p>
                <p>
                  {order.shippingAddress?.city}, {order.shippingAddress?.postalCode}
                </p>
                <p>{order.shippingAddress?.country}</p>
              </CardContent>
            </Card>

            {/* Payment Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  {t('detail.payment')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('detail.method')}:</span>
                  <span className="font-medium">{order.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('detail.paymentStatus')}:</span>
                  <span className={badgeClasses(order.paymentStatus === 'PAID' ? 'default' : 'outline')}>
                    {t(`paymentStatus.${order.paymentStatus}` as any) || order.paymentStatus}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Order Timeline */}
            <Card>
              <CardHeader>
                <CardTitle>{t('detail.timeline')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('detail.createdAt')}:</span>
                  <span>{formatDate(order.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('detail.lastUpdated')}:</span>
                  <span>{formatDate(order.updatedAt)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Danger Zone — only when the backend actually allows cancel,
                and via the dedicated cancel endpoint (saga compensation). */}
            {canCancel(order.status as OrderStatus) && (
              <Card className="border-destructive/50">
                <CardHeader>
                  <CardTitle className="text-destructive">{t('detail.dangerZone')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={handleCancel}
                    disabled={isUpdating}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    {t('actions.cancelOrder')}
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
