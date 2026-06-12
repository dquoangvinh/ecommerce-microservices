'use client';

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * VNPay Payment Callback Page
 *
 * Handles VNPay payment result callbacks
 * Response codes: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html
 *
 * Common codes:
 * - 00: Success
 * - 24: Customer cancelled
 * - 51: Insufficient funds
 * - 65: Transaction limit exceeded
 */
export default function VNPayCallbackPage() {
  const searchParams = useSearchParams();

  const responseCode = searchParams.get('vnp_ResponseCode');
  const txnRef = searchParams.get('vnp_TxnRef');
  const amount = searchParams.get('vnp_Amount');
  const transactionNo = searchParams.get('vnp_TransactionNo');

  // Relay VNPay's return params to the backend webhook so the server verifies
  // the HMAC signature and advances the saga (mark payment SUCCESS → publish
  // payment.processed → order-service completes the saga → order PAID +
  // ORDER_CREATED → confirmation email). Without this, the return URL only
  // renders a cosmetic result and the order stays PENDING forever, because
  // VNPay's server-to-server IPN cannot reach a localhost dev backend.
  // Params are forwarded verbatim (window.location.search) — the HMAC covers
  // the exact param set/encoding. Best-effort: the backend is the source of
  // truth (verifies signature); UI failure here must not block the user.
  const confirmSentRef = useRef(false);

  useEffect(() => {
    if (confirmSentRef.current) return;
    if (typeof window === 'undefined') return;
    const search = window.location.search;
    if (!search.includes('vnp_')) return;
    confirmSentRef.current = true;
    const apiBase = process.env.NEXT_PUBLIC_API_URL ?? '';
    fetch(`${apiBase}/api/v1/webhooks/vnpay${search}`, { method: 'GET' }).catch((err) => {
      // Non-fatal: backend verifies the HMAC and is the source of truth;
      // in real environments VNPay also delivers this via server-side IPN.
      console.error('VNPay return relay to backend failed', err);
    });
  }, []);

  // Determine payment status based on response code
  const isSuccess = responseCode === '00';
  const isCancelled = responseCode === '24';
  const isPending = !responseCode;

  const getStatusConfig = () => {
    if (isSuccess) {
      return {
        icon: CheckCircle,
        iconColor: 'text-green-500',
        title: 'Thanh toán thành công!',
        description: 'Đơn hàng của bạn đã được xác nhận và đang được xử lý.',
        bgColor: 'bg-green-50',
      };
    }
    if (isCancelled) {
      return {
        icon: XCircle,
        iconColor: 'text-yellow-500',
        title: 'Thanh toán đã bị hủy',
        description: 'Bạn đã hủy giao dịch thanh toán.',
        bgColor: 'bg-yellow-50',
      };
    }
    if (isPending) {
      return {
        icon: Clock,
        iconColor: 'text-blue-500',
        title: 'Đang xử lý thanh toán',
        description: 'Vui lòng đợi trong khi chúng tôi xử lý giao dịch của bạn.',
        bgColor: 'bg-blue-50',
      };
    }
    return {
      icon: XCircle,
      iconColor: 'text-red-500',
      title: 'Thanh toán thất bại',
      description: `Giao dịch không thành công. Mã lỗi: ${responseCode}`,
      bgColor: 'bg-red-50',
    };
  };

  const status = getStatusConfig();
  const StatusIcon = status.icon;

  return (
    <div className="container mx-auto px-4 py-16" data-testid="vnpay-callback-page">
      <div className="max-w-md mx-auto">
        <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", status.bgColor)}>
          <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "text-center pb-2")}>
            <div className="flex justify-center mb-4">
              <div className={`h-20 w-20 rounded-full bg-white flex items-center justify-center shadow-sm`}>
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
            {txnRef && (
              <div className="bg-white rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Mã đơn hàng:</span>
                  <span className="font-medium">{txnRef}</span>
                </div>
                {transactionNo && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Mã giao dịch:</span>
                    <span className="font-medium">{transactionNo}</span>
                  </div>
                )}
                {amount && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Số tiền:</span>
                    <span className="font-medium">
                      {new Intl.NumberFormat('vi-VN', {
                        style: 'currency',
                        currency: 'VND',
                      }).format(parseInt(amount) / 100)}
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
