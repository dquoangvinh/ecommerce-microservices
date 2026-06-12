'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * MoMo Payment Callback Page
 *
 * Handles MoMo redirect after payment completion.
 * MoMo redirects with query params: resultCode, orderId, amount, transId, message
 *
 * Common resultCodes:
 * - 0: Success
 * - 1003: Cancelled by user
 * - 1001: Failed (insufficient funds, etc.)
 * - 1005: URL/QR expired
 */
export default function MoMoCallbackPage() {
  const searchParams = useSearchParams();

  const resultCode = searchParams.get('resultCode');
  const orderId = searchParams.get('orderId');
  const amount = searchParams.get('amount');
  const transId = searchParams.get('transId');
  const message = searchParams.get('message');

  const isSuccess = resultCode === '0';
  const isCancelled = resultCode === '1003';
  const isPending = !resultCode;

  const getStatusConfig = () => {
    if (isSuccess) {
      return {
        icon: CheckCircle,
        iconColor: 'text-green-500',
        title: 'Thanh toán thành công!',
        description: 'Đơn hàng của bạn đã được xác nhận qua MoMo và đang được xử lý.',
        bgColor: 'bg-green-50',
      };
    }
    if (isCancelled) {
      return {
        icon: XCircle,
        iconColor: 'text-yellow-500',
        title: 'Thanh toán đã bị hủy',
        description: 'Bạn đã hủy giao dịch thanh toán MoMo.',
        bgColor: 'bg-yellow-50',
      };
    }
    if (isPending) {
      return {
        icon: Clock,
        iconColor: 'text-blue-500',
        title: 'Đang xử lý thanh toán',
        description: 'Vui lòng đợi trong khi chúng tôi xử lý giao dịch MoMo của bạn.',
        bgColor: 'bg-blue-50',
      };
    }
    return {
      icon: XCircle,
      iconColor: 'text-red-500',
      title: 'Thanh toán thất bại',
      description: message || `Giao dịch MoMo không thành công. Mã lỗi: ${resultCode}`,
      bgColor: 'bg-red-50',
    };
  };

  const status = getStatusConfig();
  const StatusIcon = status.icon;

  return (
    <div className="container mx-auto px-4 py-16" data-testid="momo-callback-page">
      <div className="max-w-md mx-auto">
        <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", status.bgColor)}>
          <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "text-center pb-2")}>
            <div className="flex justify-center mb-4">
              <div className="h-20 w-20 rounded-full bg-white flex items-center justify-center shadow-sm">
                <StatusIcon className={`h-10 w-10 ${status.iconColor}`} />
              </div>
            </div>
            <div className="leading-none font-semibold text-2xl" data-testid="payment-status-title">
              {status.title}
            </div>
            <div className="text-muted-foreground text-sm text-base mt-2">
              {status.description}
            </div>
          </div>
          <div className="px-6 space-y-4">
            {/* Transaction Details */}
            {orderId && (
              <div className="bg-white rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Mã đơn hàng:</span>
                  <span className="font-medium">{orderId}</span>
                </div>
                {transId && transId !== '0' && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Mã giao dịch MoMo:</span>
                    <span className="font-medium">{transId}</span>
                  </div>
                )}
                {amount && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Số tiền:</span>
                    <span className="font-medium">
                      {new Intl.NumberFormat('vi-VN', {
                        style: 'currency',
                        currency: 'VND',
                      }).format(parseInt(amount))}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 pt-4">
              {isSuccess ? (
                <>
                  <Link href="/orders" className="w-full">
                    <Button className="w-full">Xem đơn hàng</Button>
                  </Link>
                  <Link href="/products" className="w-full">
                    <Button variant="outline" className="w-full">
                      Tiếp tục mua sắm
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/checkout" className="w-full">
                    <Button className="w-full">Thử lại thanh toán</Button>
                  </Link>
                  <Link href="/" className="w-full">
                    <Button variant="outline" className="w-full">
                      Về trang chủ
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
