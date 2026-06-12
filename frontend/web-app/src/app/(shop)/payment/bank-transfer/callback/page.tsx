'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle, XCircle, Clock, AlertCircle, Copy, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCurrency } from '@/lib/utils';
import { paymentsApi } from '@/lib/api/payments';
import type { Payment } from '@/types';

/**
 * Vietnamese bank BIN code → display name mapping.
 * Source: NAPAS (National Payment Corporation of Vietnam).
 */
const BANK_NAMES: Record<string, string> = {
  '970415': 'VietinBank',
  '970436': 'Vietcombank',
  '970418': 'BIDV',
  '970405': 'Agribank',
  '970407': 'Techcombank',
  '970422': 'MB Bank',
  '970432': 'VPBank',
  '970423': 'TPBank',
  '970448': 'OCB',
  '970437': 'HDBank',
  '970441': 'VIB',
  '970443': 'SHB',
  '970431': 'Eximbank',
  '970426': 'MSB',
  '970403': 'Sacombank',
  '970414': 'Oceanbank',
  '970429': 'SCB',
  '970416': 'ACB',
  '970406': 'DongA Bank',
  '970428': 'Nam A Bank',
  '970419': 'NCB',
  '970424': 'Shinhan Bank',
  '970442': 'KBank',
  '970449': 'LPBank',
  '970433': 'VietBank',
  '970454': 'Việt Capital Bank',
  '970440': 'SeABank',
  '970427': 'VietA Bank',
  '970434': 'INDOVINA Bank',
  '970452': 'KienlongBank',
  '970430': 'PGBank',
  '970439': 'Public Bank VN',
  '970446': 'CIMB VN',
  '970425': 'ABBank',
  '970438': 'BaoViet Bank',
  '970410': 'Standard Chartered VN',
  '970400': 'Saigonbank',
  '970412': 'DONGA Bank',
  '970421': 'VRB',
  '970444': 'CBBank',
  '970457': 'Woori Bank VN',
  '970458': 'UOB VN',
  '970455': 'IBK HCM',
  '970456': 'IBK HN',
  '546034': 'CAKE by VPBank',
  '546035': 'Ubank by VPBank',
  '963388': 'VNPT Money',
};

function getBankDisplayName(bankCode: string): string {
  return BANK_NAMES[bankCode] || bankCode;
}

/**
 * Bank Transfer Payment Instructions Page
 *
 * Fetches payment details via API using orderId from URL.
 * Shows VietQR code + bank details + countdown timer.
 */
function BankTransferContent() {
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const t = useTranslations('payment.bankTransferCallback');

  const orderId = searchParams.get('orderId');

  const [payment, setPayment] = useState<Payment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Fetch payment details
  useEffect(() => {
    async function fetchPayment() {
      if (!orderId || !session?.accessToken) return;
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await paymentsApi.getByOrderId(orderId, session.accessToken);
        setPayment(result);
      } catch {
        setLoadError(t('loadError'));
      } finally {
        setIsLoading(false);
      }
    }
    fetchPayment();
  }, [orderId, session?.accessToken, t]);

  // Poll payment status every 5s while pending (detect SePay webhook confirmation)
  useEffect(() => {
    if (!orderId || !session?.accessToken || !payment) return;

    const status = payment.status?.toLowerCase();
    const isTerminal = status === 'completed' || status === 'success' || status === 'failed' || status === 'cancelled' || status === 'refunded';
    if (isTerminal) return;

    const interval = setInterval(async () => {
      try {
        const updated = await paymentsApi.getByOrderId(orderId, session.accessToken!);
        const updatedStatus = updated.status?.toLowerCase();
        if (updatedStatus !== status) {
          setPayment(updated);
        }
      } catch {
        // Silently ignore polling errors
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [orderId, session?.accessToken, payment]);

  // Countdown timer
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [isExpiredByTimer, setIsExpiredByTimer] = useState(false);

  useEffect(() => {
    if (!payment?.expiredAt) return;

    const updateCountdown = () => {
      const now = Date.now();
      const expiry = new Date(payment.expiredAt!).getTime();
      const diff = expiry - now;

      if (diff <= 0) {
        setIsExpiredByTimer(true);
        setTimeLeft('00:00');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (hours > 0) {
        setTimeLeft(`${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
      } else {
        setTimeLeft(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [payment?.expiredAt]);

  const copyToClipboard = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  const CopyButton = ({ text, label }: { text: string; label: string }) => (
    <button
      onClick={() => copyToClipboard(text, label)}
      className="p-1 hover:bg-gray-100 rounded transition-colors"
    >
      {copied === label ? (
        <Check className="h-3.5 w-3.5 text-green-500" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
      )}
    </button>
  );

  // Loading state
  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-10">
        <div className="max-w-lg mx-auto flex flex-col items-center gap-4 py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError || !payment) {
    return (
      <div className="container mx-auto px-4 py-10">
        <div className="max-w-lg mx-auto p-6 bg-red-50 rounded-xl border border-red-200 text-red-700 text-center">
          {loadError || t('loadError')}
        </div>
      </div>
    );
  }

  const status = payment.status?.toLowerCase() || 'pending';
  const isSuccess = status === 'completed' || status === 'success';
  const isPending = status === 'pending' && !isExpiredByTimer;
  const isExpired = isExpiredByTimer;

  const formatPrice = (v: number) => formatCurrency(v, 'VND', 'vi-VN');

  const getStatusConfig = () => {
    if (isSuccess) return {
      icon: CheckCircle, iconColor: 'text-green-500', bgColor: 'bg-green-50',
      title: t('successTitle'), description: t('successDesc'),
    };
    if (isPending) return {
      icon: Clock, iconColor: 'text-blue-500', bgColor: 'bg-blue-50',
      title: t('pendingTitle'), description: t('pendingDesc'),
    };
    if (isExpired) return {
      icon: AlertCircle, iconColor: 'text-orange-500', bgColor: 'bg-orange-50',
      title: t('expiredTitle'), description: t('expiredDesc'),
    };
    return {
      icon: XCircle, iconColor: 'text-red-500', bgColor: 'bg-red-50',
      title: t('failedTitle'), description: t('failedDesc'),
    };
  };

  const statusConfig = getStatusConfig();
  const StatusIcon = statusConfig.icon;

  return (
    <div className="container mx-auto px-4 py-10" data-testid="bank-transfer-callback-page">
      <div className="max-w-lg mx-auto space-y-6">
        {/* Status Header */}
        <div className={cn('rounded-xl border p-6 text-center', statusConfig.bgColor)}>
          <div className="flex justify-center mb-4">
            <div className="h-16 w-16 rounded-full bg-white flex items-center justify-center shadow-sm">
              <StatusIcon className={cn('h-8 w-8', statusConfig.iconColor)} />
            </div>
          </div>
          <h1 className="text-xl font-bold mb-1">{statusConfig.title}</h1>
          <p className="text-sm text-muted-foreground">{statusConfig.description}</p>

          {/* Countdown */}
          {isPending && timeLeft && (
            <div className="mt-4 inline-flex items-center gap-2 bg-white rounded-full px-4 py-2 shadow-sm">
              <Clock className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-medium">
                {t('timeLeft')} <span className="font-mono text-orange-600">{timeLeft}</span>
              </span>
            </div>
          )}
        </div>

        {/* QR Code + Bank Details (pending only) */}
        {isPending && (
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            {/* QR Code */}
            {payment.qrCodeUrl && (
              <div className="flex flex-col items-center p-6 border-b">
                <p className="text-sm font-medium mb-3">{t('scanQr')}</p>
                <div className="bg-white p-3 rounded-lg border">
                  <Image
                    src={payment.qrCodeUrl}
                    alt="VietQR"
                    width={250}
                    height={250}
                    className="rounded"
                    unoptimized
                  />
                </div>
              </div>
            )}

            {/* Bank Details */}
            <div className="p-6 space-y-3">
              <h3 className="font-medium text-sm mb-3">{t('manualTransfer')}</h3>

              {payment.bankCode && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">{t('bank')}</span>
                  <span className="font-medium">{getBankDisplayName(payment.bankCode)}</span>
                </div>
              )}
              {payment.accountNumber && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">{t('accountNumber')}</span>
                  <div className="flex items-center gap-1">
                    <span className="font-medium font-mono">{payment.accountNumber}</span>
                    <CopyButton text={payment.accountNumber} label="stk" />
                  </div>
                </div>
              )}
              {payment.accountName && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">{t('accountHolder')}</span>
                  <span className="font-medium">{payment.accountName}</span>
                </div>
              )}
              {payment.amount && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">{t('amount')}</span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-primary">{formatPrice(payment.amount)}</span>
                    <CopyButton text={String(payment.amount)} label="amount" />
                  </div>
                </div>
              )}
              {payment.transactionId && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">{t('transferContent')}</span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold font-mono text-primary">{payment.transactionId}</span>
                    <CopyButton text={payment.transactionId} label="code" />
                  </div>
                </div>
              )}

              {/* Warning */}
              {payment.transactionId && (
                <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <p className="text-sm text-yellow-800">
                    <strong>{t('warning')}</strong>{' '}
                    {t.rich('warningMessage', {
                      code: payment.transactionId,
                      bold: (chunks) => <strong className="text-primary">{chunks}</strong>,
                    })}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Transaction info (non-pending) */}
        {!isPending && payment.transactionId && (
          <div className="bg-card rounded-xl border p-6 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{t('transferCode')}</span>
              <span className="font-medium font-mono">{payment.transactionId}</span>
            </div>
            {payment.amount && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('amount')}</span>
                <span className="font-medium">{formatPrice(payment.amount)}</span>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-3">
          {isSuccess ? (
            <>
              <Link href="/orders"><Button className="w-full">{t('viewOrders')}</Button></Link>
              <Link href="/products"><Button variant="outline" className="w-full">{t('continueShopping')}</Button></Link>
            </>
          ) : isPending ? (
            <>
              {orderId && (
                <Link href={`/orders/${orderId}`}><Button className="w-full">{t('checkOrderStatus')}</Button></Link>
              )}
              <Link href="/products"><Button variant="outline" className="w-full">{t('continueShopping')}</Button></Link>
            </>
          ) : isExpired ? (
            <>
              <Link href="/checkout"><Button className="w-full">{t('createNewOrder')}</Button></Link>
              <Link href="/"><Button variant="outline" className="w-full">{t('backToHome')}</Button></Link>
            </>
          ) : (
            <>
              <Link href="/checkout"><Button className="w-full">{t('retryPayment')}</Button></Link>
              <Link href="/"><Button variant="outline" className="w-full">{t('backToHome')}</Button></Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BankTransferCallbackPage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto px-4 py-10">
        <div className="max-w-lg mx-auto space-y-6">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </div>
    }>
      <BankTransferContent />
    </Suspense>
  );
}
