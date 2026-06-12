'use client';

/**
 * Payment Fallback Components
 *
 * Provides fallback UI when payment methods fail:
 * - Alternative payment suggestions
 * - Quick switch to COD
 * - Retry functionality
 * - Error details (collapsible)
 * - Error boundary for payment components
 */

import {
  useState,
  useCallback,
  Component,
  type ReactNode,
  type ErrorInfo,
} from 'react';
import { motion, AnimatePresence, type Variants } from 'motion/react';
import {
  AlertCircle,
  RefreshCw,
  Truck,
  CreditCard,
  Smartphone,
  ChevronDown,
  ChevronUp,
  XCircle,
  ArrowRight,
  Shield,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { cn, badgeClasses } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { DURATIONS, EASINGS, SPRINGS } from '@/lib/animations';
import type { PaymentMethodId } from './payment-method-selector';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Payment error information
 */
export interface PaymentError {
  /** Error code */
  code?: string;
  /** Error message */
  message: string;
  /** Technical details */
  details?: string;
  /** Failed payment method */
  failedMethod?: PaymentMethodId;
  /** Timestamp */
  timestamp?: Date;
  /** Transaction ID (if available) */
  transactionId?: string;
}

/**
 * Alternative payment suggestion
 */
export interface PaymentAlternative {
  /** Payment method ID */
  id: PaymentMethodId;
  /** Display name */
  name: string;
  /** Description */
  description: string;
  /** Icon component */
  icon: React.ElementType;
  /** Badge text (optional) */
  badge?: string;
  /** Whether this is a recommended option */
  recommended?: boolean;
}

export interface PaymentFallbackProps {
  /** The payment error that occurred */
  error: PaymentError;
  /** Currently selected payment method */
  currentMethod?: PaymentMethodId;
  /** Callback when user wants to retry */
  onRetry?: () => void;
  /** Callback when user selects alternative payment */
  onSelectAlternative?: (method: PaymentMethodId) => void;
  /** Callback when user selects COD */
  onSelectCOD?: () => void;
  /** Whether retry is in progress */
  isRetrying?: boolean;
  /** Retry attempt count */
  retryCount?: number;
  /** Maximum retries */
  maxRetries?: number;
  /** Additional CSS classes */
  className?: string;
  /** Show error details by default */
  showDetailsDefault?: boolean;
  /** Custom alternatives to suggest */
  alternatives?: PaymentAlternative[];
}

export interface PaymentErrorBoundaryProps {
  /** Children to wrap */
  children: ReactNode;
  /** Fallback component to show on error */
  fallback?: (error: PaymentError, reset: () => void) => ReactNode;
  /** Callback when error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

// =============================================================================
// ANIMATION VARIANTS
// =============================================================================

const containerVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
      staggerChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: {
    opacity: 0,
    x: -10,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: SPRINGS.stiff,
  },
};

const pulseVariants: Variants = {
  pulse: {
    scale: [1, 1.02, 1],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  },
};

// =============================================================================
// DEFAULT ALTERNATIVES
// =============================================================================

const DEFAULT_ALTERNATIVES: PaymentAlternative[] = [
  {
    id: 'COD',
    name: 'Thanh toán khi nhận hàng (COD)',
    description: 'Trả tiền mặt khi nhận hàng - An toàn và tiện lợi',
    icon: Truck,
    badge: 'Khuyên dùng',
    recommended: true,
  },
  {
    id: 'VNPAY',
    name: 'VNPay',
    description: 'Thẻ ATM nội địa, thẻ quốc tế và QR Code',
    icon: CreditCard,
  },
  {
    id: 'BANK_TRANSFER',
    name: 'Chuyển khoản ngân hàng',
    description: 'Chuyển khoản trực tiếp qua Internet Banking',
    icon: CreditCard,
  },
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get user-friendly error message
 */
function getErrorDisplayMessage(error: PaymentError): string {
  const errorMessages: Record<string, string> = {
    PAYMENT_FAILED: 'Thanh toán không thành công',
    PAYMENT_DECLINED: 'Giao dịch bị từ chối',
    PAYMENT_TIMEOUT: 'Hết thời gian thanh toán',
    PAYMENT_CANCELLED: 'Thanh toán đã bị hủy',
    INSUFFICIENT_FUNDS: 'Số dư không đủ',
    CARD_EXPIRED: 'Thẻ đã hết hạn',
    INVALID_CARD: 'Thông tin thẻ không hợp lệ',
    NETWORK_ERROR: 'Lỗi kết nối mạng',
    VNPAY_ERROR: 'Lỗi thanh toán VNPay',
    MOMO_ERROR: 'Lỗi thanh toán MoMo',
    ZALOPAY_ERROR: 'Lỗi thanh toán ZaloPay',
  };

  if (error.code && errorMessages[error.code]) {
    return errorMessages[error.code];
  }

  return error.message || 'Đã xảy ra lỗi khi thanh toán';
}

/**
 * Get suggestion text based on error code
 */
function getSuggestionText(error: PaymentError): string {
  const suggestions: Record<string, string> = {
    PAYMENT_FAILED: 'Thử lại hoặc chọn phương thức thanh toán khác',
    PAYMENT_DECLINED: 'Liên hệ ngân hàng hoặc sử dụng thẻ khác',
    PAYMENT_TIMEOUT: 'Phiên thanh toán đã hết hạn. Vui lòng thử lại',
    INSUFFICIENT_FUNDS: 'Kiểm tra số dư tài khoản hoặc dùng thẻ khác',
    NETWORK_ERROR: 'Kiểm tra kết nối internet và thử lại',
  };

  return suggestions[error.code || ''] || 'Vui lòng thử phương thức thanh toán khác';
}

/**
 * Filter alternatives to exclude the failed method
 */
function filterAlternatives(
  alternatives: PaymentAlternative[],
  failedMethod?: PaymentMethodId
): PaymentAlternative[] {
  if (!failedMethod) return alternatives;
  return alternatives.filter((alt) => alt.id !== failedMethod);
}

// =============================================================================
// PAYMENT FALLBACK COMPONENT
// =============================================================================

/**
 * Payment Fallback
 *
 * Shows when a payment method fails with options to retry or choose alternatives
 *
 * @example
 * ```tsx
 * <PaymentFallback
 *   error={{
 *     code: 'PAYMENT_FAILED',
 *     message: 'Thanh toan that bai',
 *     failedMethod: 'VNPAY',
 *   }}
 *   onRetry={() => handleRetry()}
 *   onSelectCOD={() => handleCOD()}
 *   onSelectAlternative={(method) => handleSwitch(method)}
 * />
 * ```
 */
export function PaymentFallback({
  error,
  currentMethod,
  onRetry,
  onSelectAlternative,
  onSelectCOD,
  isRetrying = false,
  retryCount = 0,
  maxRetries = 3,
  className,
  showDetailsDefault = false,
  alternatives = DEFAULT_ALTERNATIVES,
}: PaymentFallbackProps) {
  const [showDetails, setShowDetails] = useState(showDetailsDefault);

  const displayMessage = getErrorDisplayMessage(error);
  const suggestionText = getSuggestionText(error);
  const filteredAlternatives = filterAlternatives(
    alternatives,
    error.failedMethod || currentMethod
  );
  const canRetry = retryCount < maxRetries;

  const handleSelectAlternative = useCallback(
    (method: PaymentMethodId) => {
      if (method === 'COD') {
        onSelectCOD?.();
      } else {
        onSelectAlternative?.(method);
      }
    },
    [onSelectAlternative, onSelectCOD]
  );

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={cn('space-y-4', className)}
    >
      {/* Error Alert */}
      <Alert variant="destructive" className="border-destructive/50">
        <XCircle className="h-5 w-5" />
        <AlertTitle className="text-lg">{displayMessage}</AlertTitle>
        <AlertDescription className="mt-2">
          <p>{suggestionText}</p>
          {error.transactionId && (
            <p className="mt-1 text-xs opacity-70">
              Mã giao dịch: {error.transactionId}
            </p>
          )}
        </AlertDescription>
      </Alert>

      {/* Retry Button */}
      {canRetry && onRetry && (
        <motion.div variants={itemVariants}>
          <Button
            onClick={onRetry}
            disabled={isRetrying}
            className="w-full"
            size="lg"
          >
            {isRetrying ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Đang thử lại... ({retryCount + 1}/{maxRetries})
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" />
                Thử lại
                {retryCount > 0 && ` (${retryCount}/${maxRetries})`}
              </>
            )}
          </Button>
        </motion.div>
      )}

      {/* Alternative Methods */}
      <motion.div variants={itemVariants}>
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
            <div className="leading-none font-semibold flex items-center gap-2 text-base">
              <Info className="h-4 w-4" />
              Chọn phương thức thanh toán khác
            </div>
          </div>
          <div className="px-6 space-y-2">
            {filteredAlternatives.map((alt) => (
              <motion.button
                key={alt.id}
                variants={itemVariants}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => handleSelectAlternative(alt.id)}
                className={cn(
                  'w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors',
                  'hover:border-primary hover:bg-primary/5',
                  alt.recommended && 'border-green-500/50 bg-green-50 dark:bg-green-950/30'
                )}
              >
                <div
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-lg',
                    alt.recommended
                      ? 'bg-green-100 dark:bg-green-900'
                      : 'bg-muted'
                  )}
                >
                  <alt.icon
                    className={cn(
                      'h-5 w-5',
                      alt.recommended
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-muted-foreground'
                    )}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{alt.name}</span>
                    {alt.badge && (
                      <span
                        className={cn(
                          badgeClasses(alt.recommended ? 'default' : 'secondary'),
                          'text-[10px] px-1.5 py-0',
                          alt.recommended && 'bg-green-600'
                        )}
                      >
                        {alt.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {alt.description}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Quick COD Option */}
      {onSelectCOD && !filteredAlternatives.some((a) => a.id === 'COD') && (
        <motion.div variants={itemVariants}>
          <motion.div
            variants={pulseVariants}
            animate="pulse"
            className="p-4 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
                <Truck className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-green-800 dark:text-green-300">
                  Chuyển sang thanh toán khi nhận hàng?
                </h4>
                <p className="text-sm text-green-700 dark:text-green-400">
                  An toàn - Không cần nhập thông tin thẻ
                </p>
              </div>
              <Button
                onClick={onSelectCOD}
                variant="default"
                className="bg-green-600 hover:bg-green-700"
              >
                Chọn COD
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Error Details (Collapsible) */}
      {(error.details || error.code) && (
        <motion.div variants={itemVariants}>
          <Collapsible open={showDetails} onOpenChange={setShowDetails}>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-between text-muted-foreground"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  Chi tiết lỗi (dành cho hỗ trợ)
                </span>
                {showDetails ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-2 p-3 bg-muted/50 rounded-lg text-xs font-mono space-y-1">
                {error.code && (
                  <p>
                    <span className="text-muted-foreground">Mã lỗi:</span>{' '}
                    {error.code}
                  </p>
                )}
                {error.details && (
                  <p>
                    <span className="text-muted-foreground">Chi tiết:</span>{' '}
                    {error.details}
                  </p>
                )}
                {error.timestamp && (
                  <p>
                    <span className="text-muted-foreground">Thời gian:</span>{' '}
                    {error.timestamp.toLocaleString('vi-VN')}
                  </p>
                )}
                {error.failedMethod && (
                  <p>
                    <span className="text-muted-foreground">Phương thức:</span>{' '}
                    {error.failedMethod}
                  </p>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
        </motion.div>
      )}

      {/* Security Message */}
      <motion.div variants={itemVariants}>
        <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
          <Shield className="h-4 w-4 text-muted-foreground shrink-0" />
          <p className="text-xs text-muted-foreground">
            Thông tin thanh toán của bạn được bảo mật.
            Liên hệ hotro@shop.vn nếu cần hỗ trợ.
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

// =============================================================================
// PAYMENT ERROR BOUNDARY
// =============================================================================

interface PaymentErrorBoundaryState {
  hasError: boolean;
  error: PaymentError | null;
}

/**
 * Payment Error Boundary
 *
 * React error boundary specifically for payment components
 *
 * @example
 * ```tsx
 * <PaymentErrorBoundary
 *   onError={(error) => logToSentry(error)}
 *   fallback={(error, reset) => (
 *     <PaymentFallback
 *       error={error}
 *       onRetry={reset}
 *     />
 *   )}
 * >
 *   <PaymentForm />
 * </PaymentErrorBoundary>
 * ```
 */
export class PaymentErrorBoundary extends Component<
  PaymentErrorBoundaryProps,
  PaymentErrorBoundaryState
> {
  constructor(props: PaymentErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): PaymentErrorBoundaryState {
    return {
      hasError: true,
      error: {
        code: 'PAYMENT_COMPONENT_ERROR',
        message: error.message || 'Đã xảy ra lỗi trong quá trình thanh toán',
        details: error.stack,
        timestamp: new Date(),
      },
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log error to monitoring service
    console.error('Payment Error Boundary caught error:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.handleReset);
      }

      // Default fallback
      return (
        <PaymentFallback
          error={this.state.error}
          onRetry={this.handleReset}
        />
      );
    }

    return this.props.children;
  }
}

// =============================================================================
// COMPACT PAYMENT ERROR
// =============================================================================

export interface CompactPaymentErrorProps {
  /** Error message */
  message: string;
  /** Callback to retry */
  onRetry?: () => void;
  /** Callback to switch to COD */
  onSwitchToCOD?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Compact payment error for inline display
 *
 * @example
 * ```tsx
 * {paymentError && (
 *   <CompactPaymentError
 *     message={paymentError.message}
 *     onRetry={() => retryPayment()}
 *     onSwitchToCOD={() => setCOD()}
 *   />
 * )}
 * ```
 */
export function CompactPaymentError({
  message,
  onRetry,
  onSwitchToCOD,
  className,
}: CompactPaymentErrorProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 p-3 bg-destructive/10 border border-destructive/30 rounded-lg',
        className
      )}
    >
      <XCircle className="h-5 w-5 text-destructive shrink-0" />
      <p className="flex-1 text-sm text-destructive">{message}</p>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3 w-3 mr-1" />
            Thử lại
          </Button>
        )}
        {onSwitchToCOD && (
          <Button
            variant="default"
            size="sm"
            onClick={onSwitchToCOD}
            className="bg-green-600 hover:bg-green-700"
          >
            <Truck className="h-3 w-3 mr-1" />
            COD
          </Button>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// PAYMENT RETRY PROGRESS
// =============================================================================

export interface PaymentRetryProgressProps {
  /** Current retry count */
  currentRetry: number;
  /** Maximum retries */
  maxRetries: number;
  /** Seconds until next retry */
  secondsUntilRetry?: number;
  /** Whether currently retrying */
  isRetrying?: boolean;
  /** Callback to cancel retry */
  onCancel?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Shows retry progress for payment operations
 */
export function PaymentRetryProgress({
  currentRetry,
  maxRetries,
  secondsUntilRetry,
  isRetrying = false,
  onCancel,
  className,
}: PaymentRetryProgressProps) {
  if (!isRetrying && !secondsUntilRetry) return null;

  return (
    <div
      className={cn(
        'flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg',
        className
      )}
    >
      <RefreshCw
        className={cn(
          'h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0',
          isRetrying && 'animate-spin'
        )}
      />
      <div className="flex-1">
        {isRetrying ? (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            Đang thử lại thanh toán... ({currentRetry}/{maxRetries})
          </p>
        ) : secondsUntilRetry ? (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            Sẽ thử lại sau {secondsUntilRetry} giây ({currentRetry}/{maxRetries})
          </p>
        ) : null}
      </div>
      {onCancel && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="text-amber-700 dark:text-amber-400 hover:text-amber-800"
        >
          Hủy
        </Button>
      )}
    </div>
  );
}

// =============================================================================
// PAYMENT SUCCESS CONFIRMATION
// =============================================================================

export interface PaymentSuccessProps {
  /** Transaction ID */
  transactionId?: string;
  /** Payment method used */
  paymentMethod?: string;
  /** Amount paid */
  amount?: number;
  /** Callback to continue */
  onContinue?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Payment success confirmation
 */
export function PaymentSuccess({
  transactionId,
  paymentMethod,
  amount,
  onContinue,
  className,
}: PaymentSuccessProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn('text-center py-8', className)}
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={SPRINGS.bouncy}
        className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900 mb-4"
      >
        <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
      </motion.div>

      <h3 className="text-xl font-semibold text-green-700 dark:text-green-400 mb-2">
        Thanh toán thành công!
      </h3>

      <div className="text-sm text-muted-foreground space-y-1 mb-6">
        {amount && (
          <p>
            Số tiền:{' '}
            <span className="font-medium text-foreground">
              {new Intl.NumberFormat('vi-VN', {
                style: 'currency',
                currency: 'VND',
              }).format(amount)}
            </span>
          </p>
        )}
        {paymentMethod && <p>Phương thức: {paymentMethod}</p>}
        {transactionId && <p>Mã giao dịch: {transactionId}</p>}
      </div>

      {onContinue && (
        <Button onClick={onContinue} className="bg-green-600 hover:bg-green-700">
          Tiếp tục
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      )}
    </motion.div>
  );
}

// =============================================================================
// EXPORTS
// =============================================================================

export type { PaymentAlternative as PaymentFallbackAlternative };
