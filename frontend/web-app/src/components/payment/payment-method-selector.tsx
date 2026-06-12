'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import {
  Building2,
  Truck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Payment method IDs supported by the system.
 *
 * Active: COD, VNPAY, MOMO, BANK_TRANSFER
 * Future: ZALOPAY, INSTALLMENT (not shown in checkout per Baymard/Raymond Chen guidelines)
 */
export type PaymentMethodId =
  | 'COD'
  | 'VNPAY'
  | 'MOMO'
  | 'ZALOPAY'
  | 'BANK_TRANSFER'
  | 'INSTALLMENT';

interface PaymentMethodConfig {
  id: PaymentMethodId;
  icon: React.ElementType;
  logoSrc?: string;
  disabled?: boolean;
}

/**
 * Active payment methods in recommended display order for Vietnam tech e-commerce.
 * Order: COD > VNPay > MoMo > Bank Transfer
 *
 * Follows Tiki checkout pattern: clean radio list with 32x32 icons.
 */
const paymentMethods: PaymentMethodConfig[] = [
  {
    id: 'COD',
    icon: Truck,
  },
  {
    id: 'VNPAY',
    icon: Building2,
    logoSrc: '/images/payment/vnpay.svg',
  },
  {
    id: 'MOMO',
    icon: Building2,
    logoSrc: '/images/payment/momo.png',
  },
  {
    id: 'BANK_TRANSFER',
    icon: Building2,
  },
];

/**
 * Maps PaymentMethodId to vi.json translation key
 */
const methodTranslationKey: Record<PaymentMethodId, string> = {
  COD: 'methods.cod',
  VNPAY: 'methods.vnpay',
  MOMO: 'methods.momo',
  ZALOPAY: 'methods.zalopay',
  BANK_TRANSFER: 'methods.bankTransfer',
  INSTALLMENT: 'methods.installment',
};

interface PaymentMethodSelectorProps {
  selectedMethod: PaymentMethodId;
  onMethodChange: (method: PaymentMethodId) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * Payment Method Selector — Tiki-style flat radio list.
 * Clean layout: radio + 32×32 icon + title + optional subtitle.
 */
export function PaymentMethodSelector({
  selectedMethod,
  onMethodChange,
  className,
  disabled = false,
}: PaymentMethodSelectorProps) {
  const t = useTranslations('payment');

  const handleMethodChange = useCallback(
    (value: string) => {
      onMethodChange(value as PaymentMethodId);
    },
    [onMethodChange]
  );

  return (
    <div className={className} role="radiogroup">
      {paymentMethods.map((method) => {
        const isDisabled = method.disabled || disabled;
        const Icon = method.icon;
        const translationKey = methodTranslationKey[method.id];

        return (
          <label
            key={method.id}
            htmlFor={`payment-${method.id}`}
            className={cn(
              'flex items-center gap-3 py-3 cursor-pointer',
              isDisabled && 'cursor-not-allowed opacity-50'
            )}
          >
            <input
              type="radio"
              name="payment-method"
              value={method.id}
              id={`payment-${method.id}`}
              checked={selectedMethod === method.id}
              onChange={() => handleMethodChange(method.id)}
              disabled={isDisabled}
              className="size-4 shrink-0 appearance-none rounded-full border border-input shadow-xs checked:border-[5px] checked:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            />

            {/* 32×32 icon — brand image or Lucide fallback */}
            {method.logoSrc ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={method.logoSrc}
                alt={t(`${translationKey}.name`)}
                width={32}
                height={32}
                className="h-8 w-8 rounded object-contain shrink-0"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded bg-muted shrink-0">
                <Icon className="h-5 w-5 text-muted-foreground" />
              </div>
            )}

            {/* Title + subtitle */}
            <div className="flex-1 min-w-0">
              <span className="text-sm font-medium">
                {t(`${translationKey}.name`)}
              </span>
              <div className="text-xs text-muted-foreground">
                {t(`${translationKey}.description`)}
              </div>
            </div>
          </label>
        );
      })}
    </div>
  );
}

/**
 * Simple payment method display for confirmation/order detail pages.
 */
interface PaymentMethodDisplayProps {
  method: PaymentMethodId;
  className?: string;
}

export function PaymentMethodDisplay({ method, className }: PaymentMethodDisplayProps) {
  const t = useTranslations('payment');
  const config = paymentMethods.find((m) => m.id === method);

  if (!config) return null;

  const Icon = config.icon;
  const translationKey = methodTranslationKey[method];

  return (
    <div className={cn('flex items-center gap-3', className)}>
      {config.logoSrc ? (
        <div className="flex h-8 w-10 items-center justify-center shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={config.logoSrc}
            alt={t(`${translationKey}.name`)}
            className="h-8 max-w-10 rounded-md object-contain"
          />
        </div>
      ) : (
        <div className="flex h-8 w-10 items-center justify-center rounded-lg bg-muted">
          <Icon className="h-4 w-4" />
        </div>
      )}
      <div>
        <p className="text-sm font-medium">{t(`${translationKey}.name`)}</p>
        <p className="text-xs text-muted-foreground">{t(`${translationKey}.description`)}</p>
      </div>
    </div>
  );
}

export type { PaymentMethodSelectorProps, PaymentMethodDisplayProps };
