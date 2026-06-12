'use client';

import { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import {
  CheckCircle,
  CircleCheck,
  Clock,
  Headset,
  MapPin,
  Mail,
  Package,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import { ordersApi } from '@/lib/api/orders';
import type { Order } from '@/types';

// ==================== Utility Functions ====================

function formatPrice(amount: number): string {
  return formatCurrency(amount, 'VND', 'vi-VN');
}

function getPaymentMethodLabel(t: (key: string) => string, method?: string): string {
  switch (method?.toUpperCase()) {
    case 'COD': return t('cod');
    case 'VNPAY': return t('vnpay');
    case 'MOMO': return t('momo');
    case 'BANK_TRANSFER': return t('bankTransfer');
    default: return method || '';
  }
}

function getPaymentHint(t: (key: string, values?: Record<string, string>) => string, method?: string, total?: number): string {
  switch (method?.toUpperCase()) {
    case 'COD': return t('codHint', { amount: formatPrice(total || 0) });
    case 'VNPAY': return t('vnpayHint');
    case 'MOMO': return t('momoHint');
    case 'BANK_TRANSFER': return t('bankTransferHint');
    default: return '';
  }
}

function getDeliveryDateText(t: (key: string, values?: Record<string, string>) => string, createdAt?: string): string {
  if (!createdAt) return t('deliveryDefault');
  const orderDate = new Date(createdAt);
  const deliveryDate = new Date(orderDate);
  deliveryDate.setDate(deliveryDate.getDate() + 4);
  const dayNames = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const dayName = dayNames[deliveryDate.getDay()];
  const dd = String(deliveryDate.getDate()).padStart(2, '0');
  const mm = String(deliveryDate.getMonth() + 1).padStart(2, '0');
  return t('deliveryDate', { date: `${dayName}, ${dd}/${mm}` });
}

// ==================== Order Timeline ====================

function OrderTimeline({ t }: { t: (key: string) => string }) {
  const steps = [
    { icon: ShoppingBag, label: t('timelineOrdered'), active: true },
    { icon: CircleCheck, label: t('timelineConfirmed'), active: true },
    { icon: Truck, label: t('timelineShipping'), active: false },
    { icon: Package, label: t('timelineDelivered'), active: false },
  ];

  return (
    <div className="flex items-center justify-between w-full max-w-md mx-auto">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center gap-1.5">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center ${
              step.active
                ? 'bg-green-100 text-green-600'
                : 'bg-muted text-muted-foreground'
            }`}>
              <step.icon className="h-4 w-4" />
            </div>
            <span className={`text-[11px] text-center leading-tight ${
              step.active ? 'font-medium text-foreground' : 'text-muted-foreground'
            }`}>
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 mx-1.5 mt-[-18px] ${
              steps[i + 1].active ? 'bg-green-300' : 'bg-muted'
            }`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ==================== Main Content ====================

function OrderConfirmationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const t = useTranslations('checkout.confirmation');

  const orderId = searchParams.get('orderId');
  const orderNumber = searchParams.get('orderNumber');

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState(true);
  const [orderError, setOrderError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchOrder() {
      setIsLoadingOrder(true);
      setOrderError(null);
      try {
        if (orderId && session?.accessToken) {
          const res = await ordersApi.getById(orderId, session.accessToken);
          if (res.data) setOrder(res.data);
          else setOrderError(t('errorLoading'));
        } else {
          router.push('/');
          return;
        }
      } catch {
        setOrderError(t('errorLoading'));
      } finally {
        setIsLoadingOrder(false);
      }
    }
    fetchOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, session?.accessToken]);

  const displayOrderNumber = order?.orderNumber || orderNumber || '';

  if (isLoadingOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10" data-testid="order-confirmation-page">
        <div className="space-y-6">
          <div className="bg-card rounded-xl border p-8 flex flex-col items-center">
            <Skeleton className="h-16 w-16 rounded-full mb-4" />
            <Skeleton className="h-7 w-72 mb-2" />
            <Skeleton className="h-5 w-56 mb-6" />
            <Skeleton className="h-20 w-full max-w-md mb-6" />
            <Skeleton className="h-11 w-48" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (orderError) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10" data-testid="order-confirmation-page">
        <div className="max-w-lg mx-auto p-6 bg-red-50 rounded-xl border border-red-200 text-red-700 text-center">
          {orderError}
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10" data-testid="order-confirmation-page">
        <div className="text-center text-muted-foreground py-16">{t('loading')}</div>
      </div>
    );
  }

  const addr = order.shippingAddress;
  const userEmail = session?.user?.email;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10" data-testid="order-confirmation-page">
      <div className="space-y-5">

        {/* ─── Success Header Card ─── */}
        <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
          {/* Green accent bar */}
          <div className="h-1 bg-green-500" />

          <div className="p-8 flex flex-col items-center text-center">
            {/* Success icon */}
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <CheckCircle className="h-9 w-9 text-green-600" />
            </div>

            <h1 className="text-2xl font-bold mb-1">{t('title')}</h1>
            <p className="text-muted-foreground text-sm mb-1">
              {t('orderCode', { code: displayOrderNumber })}
            </p>
            <p className="text-muted-foreground text-sm mb-6">
              {getPaymentHint(t, order.paymentMethod, order.total)}
            </p>

            {/* Email notice */}
            {userEmail && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg px-4 py-2.5 mb-6">
                <Mail className="h-4 w-4 shrink-0" />
                <span>{t('emailSent', { email: userEmail })}</span>
              </div>
            )}

            {/* Order Timeline */}
            <div className="w-full mb-6">
              <OrderTimeline t={t} />
            </div>

            <Separator className="mb-6" />

            {/* Payment summary */}
            <div className="w-full max-w-sm space-y-2 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('paymentMethod')}</span>
                <span className="font-medium">
                  {getPaymentMethodLabel(t, order.paymentMethod)}
                </span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-sm text-muted-foreground">{t('total')}</span>
                <span className="font-bold text-xl text-primary">
                  {formatPrice(order.total)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground text-right">{t('vatNote')}</p>
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3">
              {order.id && (
                <Button variant="outline" asChild>
                  <Link href={`/orders/${order.id}`}>{t('viewOrder')}</Link>
                </Button>
              )}
              <Button asChild>
                <Link href="/">{t('backToHome')}</Link>
              </Button>
            </div>
          </div>
        </div>

        {/* ─── Details Grid ─── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Shipping Address */}
          {addr && (
            <div className="bg-card rounded-xl border shadow-sm p-5">
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">{t('shippingAddress')}</h3>
              </div>
              <div className="text-sm space-y-1 text-muted-foreground">
                <p className="text-foreground font-medium">{addr.fullName}</p>
                <p>{addr.phone}</p>
                <p>
                  {addr.addressLine1}
                  {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                </p>
                <p>{[addr.city, addr.state].filter(Boolean).join(', ')}</p>
              </div>
            </div>
          )}

          {/* Delivery Estimate */}
          <div className="bg-card rounded-xl border shadow-sm p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold">{t('estimatedDelivery')}</h3>
            </div>
            <p className="text-sm font-medium mb-1">
              {getDeliveryDateText(t, order.createdAt)}
            </p>
            <p className="text-xs text-muted-foreground">{t('deliveryNote')}</p>
          </div>
        </div>

        {/* ─── Order Items ─── */}
        <div className="bg-card rounded-xl border shadow-sm">
          <div className="flex items-center justify-between px-5 py-4">
            <h3 className="text-sm font-semibold">
              {t('orderItems', { count: String(order.items.length) })}
            </h3>
          </div>
          <Separator />
          <div className="divide-y">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-4 px-5 py-3">
                <div className="h-14 w-14 rounded-lg bg-muted overflow-hidden shrink-0">
                  {item.productImage ? (
                    <Image
                      src={item.productImage}
                      alt={item.productName}
                      width={56}
                      height={56}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center">
                      <Package className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium line-clamp-1">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {t('quantity')}: {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-semibold shrink-0">
                  {formatPrice(item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* ─── Support ─── */}
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-2">
          <Headset className="h-4 w-4" />
          <span>{t('needHelp')}</span>
          <Link href="/contact" className="text-primary hover:underline font-medium">
            {t('contactSupport')}
          </Link>
        </div>

      </div>
    </div>
  );
}

export default function OrderConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-4 py-10">
          <div className="space-y-6">
            <div className="bg-card rounded-xl border p-8 flex flex-col items-center">
              <Skeleton className="h-16 w-16 rounded-full mb-4" />
              <Skeleton className="h-7 w-72 mb-2" />
              <Skeleton className="h-5 w-56 mb-6" />
              <Skeleton className="h-20 w-full max-w-md mb-6" />
              <Skeleton className="h-11 w-48" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-36 rounded-xl" />
              <Skeleton className="h-36 rounded-xl" />
            </div>
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      }
    >
      <OrderConfirmationContent />
    </Suspense>
  );
}
