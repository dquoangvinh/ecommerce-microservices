'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  ArrowLeft,
  Package,
  PackageCheck,
  Clock,
  CheckCircle,
  XCircle,
  Truck,
  Copy,
  Check,
  AlertCircle,
  Wallet,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { getShimmerDataURL } from '@/components/ui/optimized-image';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { ordersApi } from '@/lib/api/orders';
import { toast } from 'sonner';
import type { Order, OrderStatus, PaymentStatus } from '@/types';
import { cn, badgeClasses } from '@/lib/utils';
import type { BadgeVariant } from '@/lib/utils';

// Status configuration for display — matches backend Order.OrderStatus enum
type StatusConfig = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  variant: BadgeVariant;
  description: string;
};

const orderStatusConfig: Record<OrderStatus, StatusConfig> = {
  PENDING: {
    label: 'Chờ xử lý',
    icon: Clock,
    variant: 'secondary',
    description: 'Đơn hàng đang chờ thanh toán',
  },
  PAYMENT_PENDING: {
    label: 'Chờ thanh toán',
    icon: Wallet,
    variant: 'secondary',
    description: 'Đang chờ xác nhận thanh toán',
  },
  PAID: {
    label: 'Đã thanh toán',
    icon: Wallet,
    variant: 'default',
    description: 'Thanh toán thành công, đang chuẩn bị đơn hàng',
  },
  INVENTORY_RESERVED: {
    label: 'Đã xác nhận',
    icon: ShieldCheck,
    variant: 'default',
    description: 'Đơn hàng đã được xác nhận và giữ hàng',
  },
  PROCESSING: {
    label: 'Đang xử lý',
    icon: Package,
    variant: 'default',
    description: 'Đơn hàng đang được đóng gói',
  },
  SHIPPED: {
    label: 'Đang giao hàng',
    icon: Truck,
    variant: 'default',
    description: 'Đơn hàng đã được giao cho đơn vị vận chuyển',
  },
  DELIVERED: {
    label: 'Đã giao hàng',
    icon: PackageCheck,
    variant: 'default',
    description: 'Đơn hàng đã được giao thành công',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    icon: CheckCircle,
    variant: 'default',
    description: 'Đơn hàng đã hoàn thành',
  },
  CANCELLED: {
    label: 'Đã hủy',
    icon: XCircle,
    variant: 'destructive',
    description: 'Đơn hàng đã bị hủy',
  },
  REFUND_PENDING: {
    label: 'Đang hoàn tiền',
    icon: RotateCcw,
    variant: 'secondary',
    description: 'Đang xử lý hoàn tiền cho đơn hàng',
  },
  REFUNDED: {
    label: 'Đã hoàn tiền',
    icon: RotateCcw,
    variant: 'secondary',
    description: 'Đơn hàng đã được hoàn tiền',
  },
  FAILED: {
    label: 'Thất bại',
    icon: AlertCircle,
    variant: 'destructive',
    description: 'Đơn hàng gặp lỗi trong quá trình xử lý',
  },
};

// Fallback for any unknown status (future-proof)
const defaultStatusConfig: StatusConfig = {
  label: 'Không xác định',
  icon: Clock,
  variant: 'secondary',
  description: '',
};

// Backend API only supports: VNPAY, MOMO, BANK_TRANSFER, COD
const paymentMethodLabels: Record<string, string> = {
  VNPAY: 'Thanh toán qua VNPay',
  MOMO: 'Thanh toán qua MoMo',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
  COD: 'Thanh toán tiền mặt khi nhận hàng',
};

// Order timeline steps — varies by payment method
const onlinePaymentSteps: OrderStatus[] = [
  'PENDING',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
];

const codPaymentSteps: OrderStatus[] = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
];

function getOrderSteps(paymentMethod?: string): OrderStatus[] {
  return paymentMethod === 'COD' ? codPaymentSteps : onlinePaymentSteps;
}

const TERMINAL_STATUSES: OrderStatus[] = ['CANCELLED', 'REFUNDED', 'FAILED'];

function isTerminalStatus(status: OrderStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

function getStepIndex(status: OrderStatus, paymentMethod?: string): number {
  const steps = getOrderSteps(paymentMethod);

  // Terminal states: reach only as far as the last successful step
  // (computed separately from statusHistory in the caller — see getLastReachedStepIndex)
  if (isTerminalStatus(status)) return -1;

  // Intermediate saga states map to the closest visible step
  if (status === 'PAYMENT_PENDING') return 0;
  if (status === 'INVENTORY_RESERVED') {
    return paymentMethod === 'COD' ? 0 : 1;
  }
  if (status === 'COMPLETED') return steps.length - 1;

  const idx = steps.indexOf(status);
  return idx >= 0 ? idx : 0;
}

/**
 * For terminal orders (CANCELLED, REFUNDED, FAILED), walk the statusHistory to
 * find the furthest step that was actually reached before the terminal event.
 * This powers the "keep timeline visible with a red terminal node" pattern
 * used by Shopee / Taobao / Flipkart.
 */
function getLastReachedStepIndex(
  statusHistory: Order['statusHistory'] | undefined,
  paymentMethod?: string,
): number {
  if (!statusHistory?.length) return -1;
  const steps = getOrderSteps(paymentMethod);
  let furthest = -1;
  for (const entry of statusHistory) {
    const idx = steps.indexOf(entry.newStatus);
    if (idx > furthest) furthest = idx;
    // Map saga-intermediate states too
    if (entry.newStatus === 'COMPLETED') furthest = steps.length - 1;
    if (entry.newStatus === 'INVENTORY_RESERVED') {
      const mapped = paymentMethod === 'COD' ? 0 : 1;
      if (mapped > furthest) furthest = mapped;
    }
  }
  return furthest;
}

/**
 * Get the timestamp for the first time an order entered a given status.
 * Returns null if the status was never reached.
 */
function getStepTimestamp(
  statusHistory: Order['statusHistory'] | undefined,
  step: OrderStatus,
): string | null {
  if (!statusHistory?.length) return null;
  // statusHistory is usually ordered chronologically; take the earliest match
  const match = [...statusHistory]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .find((h) => h.newStatus === step);
  return match?.createdAt ?? null;
}

function formatStepTime(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedOrderNumber, setCopiedOrderNumber] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const orderId = params.id as string;

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push(`/login?callbackUrl=/orders/${orderId}`);
      return;
    }

    if (authStatus === 'authenticated' && orderId) {
      fetchOrder();
    }
  }, [authStatus, orderId, router]);

  const fetchOrder = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/orders/${orderId}`);
      const result = await response.json();

      if (!response.ok) {
        setError(result.error?.message || 'Không thể tải thông tin đơn hàng');
        return;
      }

      if (result.data) {
        setOrder(result.data);
      } else {
        setError('Không tìm thấy đơn hàng');
      }
    } catch (err) {
      console.error('Failed to fetch order:', err);
      setError('Không thể kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(price);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const copyOrderNumber = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      setCopiedOrderNumber(true);
      toast.success('Đã sao chép mã đơn hàng');
      setTimeout(() => setCopiedOrderNumber(false), 2000);
    } catch {
      toast.error('Không thể sao chép');
    }
  };

  const cancelOrder = async () => {
    if (!order || !session?.accessToken) return;
    setIsCancelling(true);
    try {
      await ordersApi.cancel(order.id, 'Khách hàng yêu cầu hủy đơn', session.accessToken);
      toast.success('Đơn hàng đã được hủy thành công');
      fetchOrder();
    } catch (err) {
      console.error('Failed to cancel order:', err);
      toast.error('Không thể hủy đơn hàng. Vui lòng thử lại.');
    } finally {
      setIsCancelling(false);
    }
  };

  // Loading state
  if (authStatus === 'loading' || isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-48" />
        <div className="grid gap-4 md:grid-cols-3 mt-6">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
        <Skeleton className="h-64 mt-4" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="py-16">
        <div className="max-w-md mx-auto text-center">
          <div className="mb-6 flex justify-center">
            <div className="h-16 w-16 rounded-full bg-red-100 flex items-center justify-center">
              <XCircle className="h-8 w-8 text-red-600" />
            </div>
          </div>
          <h1 className="text-2xl font-bold mb-2">Lỗi</h1>
          <p className="text-muted-foreground mb-6">{error}</p>
          <div className="flex gap-4 justify-center">
            <Button variant="outline" onClick={() => router.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Quay lại
            </Button>
            <Button onClick={fetchOrder}>Thử lại</Button>
          </div>
        </div>
      </div>
    );
  }

  // Not found state
  if (!order) {
    return (
      <div className="py-16">
        <div className="max-w-md mx-auto text-center">
          <div className="mb-6 flex justify-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
              <Package className="h-8 w-8 text-muted-foreground" />
            </div>
          </div>
          <h1 className="text-2xl font-bold mb-2">Không tìm thấy đơn hàng</h1>
          <p className="text-muted-foreground mb-6">
            Đơn hàng không tồn tại hoặc bạn không có quyền xem.
          </p>
          <Link href="/orders">
            <Button>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Xem tất cả đơn hàng
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const statusInfo = orderStatusConfig[order.status] ?? defaultStatusConfig;
  const StatusIcon = statusInfo.icon;
  const steps = getOrderSteps(order.paymentMethod);
  const isTerminal = isTerminalStatus(order.status);
  // Terminal orders: mark steps up to the last one actually reached as completed,
  // then render a red "X" node at that position instead of hiding the stepper.
  const currentStepIndex = isTerminal
    ? getLastReachedStepIndex(order.statusHistory, order.paymentMethod)
    : getStepIndex(order.status, order.paymentMethod);

  // Status color for the inline status text (Tiki style)
  const statusTextColor: Record<string, string> = {
    CANCELLED: 'text-red-500',
    FAILED: 'text-red-500',
    REFUNDED: 'text-orange-500',
    REFUND_PENDING: 'text-orange-500',
    DELIVERED: 'text-green-600',
    COMPLETED: 'text-green-600',
  };

  return (
    <div className="space-y-6">
      {/* ── Order Header (Tiki style) ── */}
      <div className="rounded-lg border bg-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold">
                Chi tiết đơn hàng #{order.orderNumber}
              </h1>
              <span className="text-muted-foreground">-</span>
              <span className={cn('font-semibold', statusTextColor[order.status] || 'text-blue-600')}>
                {statusInfo.label}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={copyOrderNumber}
              >
                {copiedOrderNumber ? (
                  <Check className="h-3.5 w-3.5 text-green-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Ngày đặt hàng: {formatDate(order.createdAt)}
            </p>
          </div>
        </div>

        {/* Order Timeline (progress stepper) */}
        {(currentStepIndex >= 0 || isTerminal) && (
          <div className="mt-6 pt-5 border-t">
            {isTerminal && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                <span className="font-medium">{statusInfo.label}:</span>{' '}
                {statusInfo.description}
              </div>
            )}
            <div className="relative">
              {/*
                Progress line (absolute, behind circles).
                Inset by half the circle width (40px / 2 = 20px = Tailwind `5`)
                so the line starts/ends at the center of the first/last circle
                instead of overshooting — matches Material 3 / Shopee / Tiki.
              */}
              <div
                className="absolute top-[20px] left-5 right-5 h-[2px] bg-muted -z-0"
                aria-hidden="true"
              >
                <div
                  className={cn(
                    'h-full transition-all duration-500',
                    isTerminal ? 'bg-red-400' : 'bg-primary',
                  )}
                  style={{
                    width: `${
                      currentStepIndex >= 0
                        ? (currentStepIndex / (steps.length - 1)) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>

              <ol
                className="relative flex justify-between"
                aria-label="Trạng thái đơn hàng"
              >
                {steps.map((step, index) => {
                  const stepConfig = orderStatusConfig[step];
                  const StepIcon = stepConfig.icon;
                  const isCompleted = index <= currentStepIndex;
                  const isCurrent = !isTerminal && index === currentStepIndex;
                  // For terminal orders, the last-reached step displays as a red X
                  const isTerminalNode = isTerminal && index === currentStepIndex;
                  const timestamp = getStepTimestamp(order.statusHistory, step);

                  return (
                    <li
                      key={step}
                      aria-current={isCurrent ? 'step' : undefined}
                      className="relative z-10 flex max-w-[100px] flex-col items-center"
                    >
                      <div
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                          isTerminalNode
                            ? 'bg-red-500 text-white'
                            : isCompleted
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground',
                          isCurrent && 'ring-4 ring-primary/20 animate-pulse',
                          isTerminalNode && 'ring-4 ring-red-500/20',
                        )}
                      >
                        {isTerminalNode ? (
                          <XCircle className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <StepIcon className="h-5 w-5" aria-hidden="true" />
                        )}
                      </div>
                      <span
                        className={cn(
                          'mt-2 px-1 text-center text-[11px] leading-tight sm:text-xs',
                          isTerminalNode
                            ? 'font-medium text-red-600'
                            : isCompleted
                              ? 'font-medium text-foreground'
                              : 'text-muted-foreground',
                        )}
                      >
                        {isTerminalNode ? statusInfo.label : stepConfig.label}
                      </span>
                      {timestamp && (
                        <span className="mt-0.5 hidden text-[10px] text-muted-foreground sm:block">
                          {formatStepTime(timestamp)}
                        </span>
                      )}
                      {/* Screen reader context */}
                      <span className="sr-only">
                        Bước {index + 1} trên {steps.length}:{' '}
                        {isTerminalNode ? statusInfo.label : stepConfig.label}
                        {isCompleted && !isCurrent && !isTerminalNode && ', đã hoàn thành'}
                        {isCurrent && ', đang thực hiện'}
                        {timestamp && `, lúc ${formatStepTime(timestamp)}`}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* ── 3 Info Cards Row (Tiki style) ── */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Shipping Address */}
        <div className="rounded-lg border bg-card p-5">
          <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-3">
            Địa chỉ người nhận
          </h3>
          <div className="space-y-1.5 text-sm">
            <p className="font-semibold text-foreground">
              {order.shippingAddress.fullName}
            </p>
            <p className="text-muted-foreground">
              <span className="text-foreground/70">Địa chỉ: </span>
              {order.shippingAddress.addressLine1}
              {order.shippingAddress.addressLine2 && `, ${order.shippingAddress.addressLine2}`}
              {order.shippingAddress.city && `, ${order.shippingAddress.city}`}
              {order.shippingAddress.state && `, ${order.shippingAddress.state}`}
            </p>
            <p className="text-muted-foreground">
              <span className="text-foreground/70">Điện thoại: </span>
              {order.shippingAddress.phone}
            </p>
          </div>
        </div>

        {/* Delivery Method */}
        <div className="rounded-lg border bg-card p-5">
          <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-3">
            Hình thức giao hàng
          </h3>
          <div className="space-y-1.5 text-sm">
            <p className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" />
              <span className="font-medium">Giao hàng tiêu chuẩn</span>
            </p>
            {order.shippingCost === 0 ? (
              <p className="text-green-600 font-medium">Miễn phí vận chuyển</p>
            ) : (
              <p className="text-muted-foreground">
                Phí vận chuyển: {formatPrice(order.shippingCost)}
              </p>
            )}
          </div>
        </div>

        {/* Payment Method */}
        <div className="rounded-lg border bg-card p-5">
          <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-3">
            Hình thức thanh toán
          </h3>
          <div className="space-y-1.5 text-sm">
            <p className="text-foreground">
              {paymentMethodLabels[order.paymentMethod || ''] || order.paymentMethod || 'Không xác định'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Product Table (Tiki style) ── */}
      <div className="rounded-lg border bg-card overflow-hidden">
        {/* Desktop table */}
        <div className="hidden md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left py-3 px-5 font-medium text-muted-foreground">Sản phẩm</th>
                <th className="text-right py-3 px-4 font-medium text-muted-foreground w-28">Giá</th>
                <th className="text-center py-3 px-4 font-medium text-muted-foreground w-24">Số lượng</th>
                <th className="text-right py-3 px-4 font-medium text-muted-foreground w-28">Giảm giá</th>
                <th className="text-right py-3 px-5 font-medium text-muted-foreground w-32">Tạm tính</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, idx) => (
                <tr
                  key={item.id}
                  className={cn(idx !== order.items.length - 1 && 'border-b')}
                >
                  <td className="py-4 px-5">
                    <div className="flex gap-3 items-start">
                      <div className="relative h-16 w-16 rounded-md overflow-hidden bg-muted flex-shrink-0">
                        {item.productImage ? (
                          <Image
                            src={item.productImage}
                            alt={item.productName}
                            fill
                            className="object-cover"
                            sizes="64px"
                            placeholder="blur"
                            blurDataURL={getShimmerDataURL(64, 64)}
                            loading="lazy"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center">
                            <Package className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/products/by-id/${item.productId}`}
                          className="font-medium hover:text-primary hover:underline line-clamp-2 text-sm"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          SKU: {item.sku}
                        </p>
                        <div className="flex items-center gap-3 pt-0.5">
                          <Link
                            href={`/products/by-id/${item.productId}`}
                            className="text-xs text-primary hover:underline"
                          >
                            Mua lại
                          </Link>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-right align-top">
                    {formatPrice(item.price)}
                  </td>
                  <td className="py-4 px-4 text-center align-top">
                    {item.quantity}
                  </td>
                  <td className="py-4 px-4 text-right align-top">
                    0 ₫
                  </td>
                  <td className="py-4 px-5 text-right align-top font-medium">
                    {formatPrice(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards (responsive fallback) */}
        <div className="md:hidden divide-y">
          {order.items.map((item) => (
            <div key={item.id} className="p-4 flex gap-3">
              <div className="relative h-20 w-20 rounded-md overflow-hidden bg-muted flex-shrink-0">
                {item.productImage ? (
                  <Image
                    src={item.productImage}
                    alt={item.productName}
                    fill
                    className="object-cover"
                    sizes="80px"
                    placeholder="blur"
                    blurDataURL={getShimmerDataURL(80, 80)}
                    loading="lazy"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <Package className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <Link
                  href={`/products/by-id/${item.productId}`}
                  className="font-medium hover:underline line-clamp-2 text-sm"
                >
                  {item.productName}
                </Link>
                <p className="text-xs text-muted-foreground mt-0.5">
                  SKU: {item.sku}
                </p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm text-muted-foreground">
                    {formatPrice(item.price)} x {item.quantity}
                  </span>
                  <span className="font-medium text-sm">
                    {formatPrice(item.total)}
                  </span>
                </div>
                <Link
                  href={`/products/by-id/${item.productId}`}
                  className="text-xs text-primary hover:underline mt-1 inline-block"
                >
                  Mua lại
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* ── Order Totals Footer (Tiki style) ── */}
        <div className="border-t bg-muted/30">
          <div className="flex flex-col items-end px-5 py-4 space-y-2">
            <div className="w-full max-w-xs space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tạm tính</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Phí vận chuyển</span>
                <span>{formatPrice(order.shippingCost)}</span>
              </div>
              {order.shippingCost > 0 && order.discount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Giảm giá vận chuyển</span>
                  <span className="text-green-600">-{formatPrice(order.discount)}</span>
                </div>
              )}
              {order.discount > 0 && order.shippingCost === 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Giảm giá</span>
                  <span className="text-green-600">-{formatPrice(order.discount)}</span>
                </div>
              )}
              {order.tax > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Thuế</span>
                  <span>{formatPrice(order.tax)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Tổng cộng</span>
                <span className="text-red-600 text-lg">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Action Buttons & Back Link ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          href="/orders"
          className="inline-flex items-center text-sm text-primary hover:underline"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Quay lại đơn hàng của tôi
        </Link>

        <div className="flex gap-3">
          {/* Track Order - show for shipped or delivered orders */}
          {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && (
            <Link href={`/orders/${orderId}/tracking`}>
              <Button variant="outline" size="sm">
                <Truck className="mr-2 h-4 w-4" />
                Theo dõi vận chuyển
              </Button>
            </Link>
          )}

          {/* Cancel Order - show for early states */}
          {(order.status === 'PENDING' || order.status === 'PAYMENT_PENDING' || order.status === 'PROCESSING') && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={isCancelling}>
                  {isCancelling ? 'Đang hủy...' : 'Hủy đơn hàng'}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Xác nhận hủy đơn hàng</AlertDialogTitle>
                  <AlertDialogDescription>
                    Bạn có chắc muốn hủy đơn hàng #{order.orderNumber}? Hành động này không thể hoàn tác.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Không, giữ đơn</AlertDialogCancel>
                  <AlertDialogAction onClick={cancelOrder} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Xác nhận hủy
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          {/* Return/Refund - show for delivered orders */}
          {order.status === 'DELIVERED' && (
            <Button variant="outline" size="sm" disabled>
              Yêu cầu hoàn trả
            </Button>
          )}
        </div>
      </div>

      {/* Order Notes */}
      {order.notes && (
        <div className="rounded-lg border bg-card p-5">
          <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">
            Ghi chú đơn hàng
          </h3>
          <p className="text-sm text-muted-foreground">{order.notes}</p>
        </div>
      )}
    </div>
  );
}
