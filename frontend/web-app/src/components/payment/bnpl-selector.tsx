'use client';

import { useState, useMemo } from 'react';
import { Calculator, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn, badgeClasses } from '@/lib/utils';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

/**
 * BNPL (Buy Now Pay Later) provider types
 */
export type BNPLProvider = 'KREDIVO' | 'FUNDIIN' | 'HOME_CREDIT';

/**
 * Installment term options
 */
export type InstallmentTerm = 3 | 6 | 12;

interface InstallmentOption {
  term: InstallmentTerm;
  interestRate: number; // Annual percentage rate
  monthlyPayment: number;
  totalAmount: number;
  totalInterest: number;
}

interface BNPLProviderInfo {
  id: BNPLProvider;
  name: string;
  description: string;
  minAmount: number; // VND
  maxAmount: number; // VND
  availableTerms: InstallmentTerm[];
  interestRates: Record<InstallmentTerm, number>; // % per year
  processingFee: number; // Fixed fee in VND
  badge?: string;
}

/**
 * BNPL providers configuration
 * Note: These are demo values - actual rates should come from provider APIs
 */
const bnplProviders: BNPLProviderInfo[] = [
  {
    id: 'KREDIVO',
    name: 'Kredivo',
    description: 'Mua truoc tra sau - Duyet nhanh trong 2 phut',
    minAmount: 500000,
    maxAmount: 30000000,
    availableTerms: [3, 6, 12],
    interestRates: { 3: 0, 6: 2.95, 12: 2.95 }, // 0% for 3 months promo
    processingFee: 0,
    badge: '0% lai suat 3 thang',
  },
  {
    id: 'FUNDIIN',
    name: 'Fundiin',
    description: 'Chia nho thanh toan - Khong can the tin dung',
    minAmount: 200000,
    maxAmount: 20000000,
    availableTerms: [3, 6],
    interestRates: { 3: 0, 6: 0, 12: 0 }, // 0% interest - merchant absorbs
    processingFee: 0,
    badge: '0% lai suat',
  },
  {
    id: 'HOME_CREDIT',
    name: 'Home Credit',
    description: 'Tra gop qua the tin dung ao - Duyet tu dong',
    minAmount: 1000000,
    maxAmount: 50000000,
    availableTerms: [3, 6, 12],
    interestRates: { 3: 1.99, 6: 1.99, 12: 1.99 }, // % per month
    processingFee: 50000,
  },
];

interface BNPLSelectorProps {
  /** Order amount in VND */
  orderAmount: number;
  /** Currently selected provider */
  selectedProvider?: BNPLProvider;
  /** Currently selected term */
  selectedTerm?: InstallmentTerm;
  /** Callback when provider changes */
  onProviderChange?: (provider: BNPLProvider) => void;
  /** Callback when term changes */
  onTermChange?: (term: InstallmentTerm) => void;
  /** Additional CSS classes */
  className?: string;
  /** Whether the selector is disabled */
  disabled?: boolean;
}

/**
 * Calculates installment options for a given provider and amount
 */
function calculateInstallment(
  provider: BNPLProviderInfo,
  amount: number,
  term: InstallmentTerm
): InstallmentOption {
  const annualRate = provider.interestRates[term] || 0;
  const monthlyRate = annualRate / 12 / 100;

  let totalInterest = 0;
  let monthlyPayment = amount / term;

  if (monthlyRate > 0) {
    // Standard amortization formula
    monthlyPayment = (amount * monthlyRate * Math.pow(1 + monthlyRate, term)) /
                     (Math.pow(1 + monthlyRate, term) - 1);
    totalInterest = (monthlyPayment * term) - amount;
  }

  const totalAmount = amount + totalInterest + provider.processingFee;

  return {
    term,
    interestRate: annualRate,
    monthlyPayment: Math.round(monthlyPayment),
    totalAmount: Math.round(totalAmount),
    totalInterest: Math.round(totalInterest),
  };
}

/**
 * Format currency in VND
 */
function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * BNPL Selector Component
 * Allows users to select a BNPL provider and installment term
 */
export function BNPLSelector({
  orderAmount,
  selectedProvider,
  selectedTerm,
  onProviderChange,
  onTermChange,
  className,
  disabled = false,
}: BNPLSelectorProps) {
  // Default to Kredivo if not specified
  const [activeProvider, setActiveProvider] = useState<BNPLProvider>(
    selectedProvider || 'KREDIVO'
  );
  const [activeTerm, setActiveTerm] = useState<InstallmentTerm>(
    selectedTerm || 3
  );

  // Get current provider info
  const currentProvider = useMemo(
    () => bnplProviders.find((p) => p.id === activeProvider) || bnplProviders[0],
    [activeProvider]
  );

  // Check eligibility
  const isEligible = useMemo(() => {
    return orderAmount >= currentProvider.minAmount &&
           orderAmount <= currentProvider.maxAmount;
  }, [orderAmount, currentProvider]);

  // Calculate installment options for current provider
  const installmentOptions = useMemo(() => {
    return currentProvider.availableTerms.map((term) =>
      calculateInstallment(currentProvider, orderAmount, term)
    );
  }, [currentProvider, orderAmount]);

  // Get current installment details
  const currentInstallment = useMemo(() => {
    return installmentOptions.find((opt) => opt.term === activeTerm) || installmentOptions[0];
  }, [installmentOptions, activeTerm]);

  const handleProviderChange = (providerId: string) => {
    const provider = providerId as BNPLProvider;
    setActiveProvider(provider);
    onProviderChange?.(provider);

    // Reset term if not available for new provider
    const newProvider = bnplProviders.find((p) => p.id === provider);
    if (newProvider && !newProvider.availableTerms.includes(activeTerm)) {
      const newTerm = newProvider.availableTerms[0];
      setActiveTerm(newTerm);
      onTermChange?.(newTerm);
    }
  };

  const handleTermChange = (termStr: string) => {
    const term = parseInt(termStr) as InstallmentTerm;
    setActiveTerm(term);
    onTermChange?.(term);
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* Provider Selection */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Chon nha cung cap</label>
        <div role="radiogroup" className="grid gap-2">
          {bnplProviders.map((provider) => {
            const isProviderEligible =
              orderAmount >= provider.minAmount &&
              orderAmount <= provider.maxAmount;

            return (
              <div key={provider.id} className="relative">
                <label
                  className={cn(
                    'flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-all',
                    activeProvider === provider.id
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'hover:border-muted-foreground/50',
                    !isProviderEligible && 'opacity-50 cursor-not-allowed',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  <input
                    type="radio"
                    name="bnpl-provider"
                    value={provider.id}
                    checked={activeProvider === provider.id}
                    onChange={() => handleProviderChange(provider.id)}
                    disabled={!isProviderEligible || disabled}
                    className="size-4 shrink-0 appearance-none rounded-full border border-input shadow-xs checked:border-[5px] checked:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{provider.name}</span>
                      {provider.badge && (
                        <span className={cn(badgeClasses("secondary"), "text-[10px] px-1.5 py-0")}>
                          {provider.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {provider.description}
                    </p>
                    {!isProviderEligible && (
                      <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Don hang tu {formatVND(provider.minAmount)} - {formatVND(provider.maxAmount)}
                      </p>
                    )}
                  </div>
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Term Selection */}
      {isEligible && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Ky han tra gop</label>
          <div role="radiogroup" className="grid grid-cols-3 gap-2">
            {installmentOptions.map((option) => (
              <div key={option.term} className="relative">
                <label
                  className={cn(
                    'flex flex-col items-center p-3 border rounded-lg cursor-pointer transition-all text-center',
                    activeTerm === option.term
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'hover:border-muted-foreground/50',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  <input
                    type="radio"
                    name="bnpl-term"
                    value={option.term.toString()}
                    checked={activeTerm === option.term}
                    onChange={() => handleTermChange(option.term.toString())}
                    disabled={disabled}
                    className="size-4 shrink-0 appearance-none rounded-full border border-input shadow-xs checked:border-[5px] checked:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sr-only"
                  />
                  <span className="text-lg font-bold">{option.term}</span>
                  <span className="text-xs text-muted-foreground">thang</span>
                  {option.interestRate === 0 && (
                    <span className={cn(badgeClasses(), "mt-1 text-[9px] px-1 py-0 bg-green-600")}>
                      0% lai
                    </span>
                  )}
                </label>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Summary */}
      {isEligible && currentInstallment && (
        <div className="p-4 bg-muted/50 rounded-lg space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Calculator className="h-4 w-4" />
            Chi tiet tra gop
          </div>

          <div className="space-y-2 text-sm">
            {/* Monthly payment - highlighted */}
            <div className="flex justify-between items-center p-2 bg-primary/10 rounded-md">
              <span className="font-medium">Thanh toan moi thang</span>
              <span className="text-lg font-bold text-primary">
                {formatVND(currentInstallment.monthlyPayment)}
              </span>
            </div>

            {/* Original amount */}
            <div className="flex justify-between text-muted-foreground">
              <span>Gia tri don hang</span>
              <span>{formatVND(orderAmount)}</span>
            </div>

            {/* Interest */}
            <div className="flex justify-between text-muted-foreground">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger className="flex items-center gap-1">
                    <span>Lai suat ({currentInstallment.interestRate}%/nam)</span>
                    <Info className="h-3 w-3" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs">
                      Lai suat {currentInstallment.interestRate}% moi nam
                      <br />
                      tuong duong {(currentInstallment.interestRate / 12).toFixed(2)}% moi thang
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <span>
                {currentInstallment.totalInterest === 0 ? (
                  <span className="text-green-600 dark:text-green-400">Mien phi</span>
                ) : (
                  formatVND(currentInstallment.totalInterest)
                )}
              </span>
            </div>

            {/* Processing fee */}
            {currentProvider.processingFee > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Phi xu ly</span>
                <span>{formatVND(currentProvider.processingFee)}</span>
              </div>
            )}

            {/* Total */}
            <div className="flex justify-between pt-2 border-t font-medium">
              <span>Tong thanh toan</span>
              <span>{formatVND(currentInstallment.totalAmount)}</span>
            </div>
          </div>

          {/* Benefits */}
          <div className="space-y-1.5 pt-2 border-t">
            <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Duyet nhanh - Khong can chung minh thu nhap</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Thanh toan linh hoat qua nhieu kenh</span>
            </div>
            {currentInstallment.interestRate === 0 && (
              <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Lai suat 0% trong {currentInstallment.term} thang</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ineligible message */}
      {!isEligible && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg">
          <div className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Don hang chua du dieu kien</p>
              <p className="text-xs mt-1">
                Gia tri don hang phai tu {formatVND(currentProvider.minAmount)} den{' '}
                {formatVND(currentProvider.maxAmount)} de su dung {currentProvider.name}.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Terms notice */}
      <p className="text-[10px] text-muted-foreground text-center">
        Bang viec chon tra gop, ban dong y voi{' '}
        <a href="/terms/bnpl" className="underline hover:text-primary">
          Dieu khoan tra gop
        </a>{' '}
        va{' '}
        <a href="/privacy" className="underline hover:text-primary">
          Chinh sach bao mat
        </a>
      </p>
    </div>
  );
}

export type { BNPLSelectorProps, InstallmentOption, BNPLProviderInfo };
