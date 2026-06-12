'use client';

import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { PaymentStatusBadge } from './payment-status-badge';
import { PaymentMethodBadge } from './payment-method-badge';
import {
  Copy,
  ExternalLink,
  Calendar,
  CreditCard,
  Hash,
  User,
  ShoppingCart,
} from 'lucide-react';
import type { Payment } from '@/types';
import { toast } from 'sonner';

interface PaymentDetailModalProps {
  payment: Payment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onViewOrder?: (orderId: string) => void;
}

function formatCurrency(amount: number, currency = 'VND'): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency,
  }).format(amount);
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleString('vi-VN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PaymentDetailModal({
  payment,
  open,
  onOpenChange,
  onViewOrder,
}: PaymentDetailModalProps) {
  const t = useTranslations('admin.payments.detail');

  if (!payment) return null;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t('copied', { label }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg overscroll-contain">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-balance">
            <CreditCard className="h-5 w-5" aria-hidden="true" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>
            {t('description')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status and Method */}
          <div className="flex items-center justify-between">
            <PaymentStatusBadge status={payment.status} />
            <PaymentMethodBadge method={payment.method} />
          </div>

          <Separator />

          {/* Amount */}
          <div className="text-center py-2">
            <p className="text-sm text-muted-foreground">{t('amount')}</p>
            <p className="text-3xl font-bold tabular-nums">
              {formatCurrency(payment.amount, payment.currency)}
            </p>
          </div>

          <Separator />

          {/* Details */}
          <div className="grid gap-3">
            {/* Payment ID */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Hash className="h-4 w-4" aria-hidden="true" />
                <span className="text-sm">{t('paymentId')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm tabular-nums">{payment.id.slice(0, 12)}&hellip;</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label={t('copyPaymentId')}
                  onClick={() => copyToClipboard(payment.id, t('paymentId'))}
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Order ID */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-muted-foreground">
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                <span className="text-sm">{t('orderId')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm tabular-nums">{payment.orderId.slice(0, 12)}&hellip;</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label={t('viewOrder')}
                  onClick={() => onViewOrder?.(payment.orderId)}
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* User ID */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="text-sm">{t('userId')}</span>
              </div>
              <span className="font-mono text-sm tabular-nums">{payment.userId.slice(0, 12)}&hellip;</span>
            </div>

            {/* Transaction ID */}
            {payment.transactionId && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Hash className="h-4 w-4" aria-hidden="true" />
                  <span className="text-sm">{t('transactionId')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm tabular-nums">{payment.transactionId}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    aria-label={t('copyTransactionId')}
                    onClick={() =>
                      copyToClipboard(payment.transactionId!, t('transactionId'))
                    }
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {/* Created At */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span className="text-sm">{t('createdAt')}</span>
              </div>
              <span className="text-sm tabular-nums">{formatDate(payment.createdAt)}</span>
            </div>

            {/* Paid At */}
            {payment.paidAt && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  <span className="text-sm">{t('paidAt')}</span>
                </div>
                <span className="text-sm tabular-nums">{formatDate(payment.paidAt)}</span>
              </div>
            )}
          </div>

          {/* Gateway Response */}
          {payment.gatewayResponse && (
            <>
              <Separator />
              <div>
                <p className="text-sm font-medium mb-2">{t('gatewayResponse')}</p>
                <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
                  {payment.gatewayResponse}
                </pre>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
