// Security badges
export { SecurityBadges, SecurityBadgesInline } from './security-badges';

// Policy links
export {
  PolicyLinks,
  MoneyBackGuarantee,
  PolicyBadges,
} from './policy-links';

// Customer support
export {
  CustomerSupport,
  CustomerSupportInline,
  CustomerSupportPopover,
  FloatingHelpButton,
} from './customer-support';

// Address selector
export { AddressSelector } from './address-selector';

// Order Summary Card (Phase 6)
export { OrderSummaryCard, OrderSummaryMobile } from './order-summary-card';
export type { OrderSummaryCardProps } from './order-summary-card';

// Price Breakdown (Phase 6)
export { PriceBreakdown, PriceBreakdownCompact } from './price-breakdown';
export type { PriceBreakdownProps, PriceBreakdownItem } from './price-breakdown';

// Order Review Step (Phase 6)
export { OrderReviewStep, OrderReviewSummary } from './order-review-step';
export type {
  OrderReviewData,
  OrderReviewPricing,
  OrderReviewStepProps,
} from './order-review-step';

// Checkout Progress (Phase 7)
export {
  CheckoutProgress,
  StepIndicatorText,
  MiniProgressBar,
  CompactStepIndicator,
  CHECKOUT_STEPS,
} from './checkout-progress';
export type {
  CheckoutStep,
  CheckoutProgressProps,
  StepIndicatorTextProps,
  MiniProgressBarProps,
  CompactStepIndicatorProps,
} from './checkout-progress';

// Gift Options (Phase 9.4)
export {
  GiftOptions,
  GiftOptionsCollapsible,
  createDefaultGiftOptions,
} from './gift-options';
export type { GiftOptionsData, GiftOptionsProps } from './gift-options';

export {
  GiftWrapOption,
  GiftWrapPreview,
} from './gift-wrap-option';
export type { GiftWrapStyle, GiftWrapOptionProps } from './gift-wrap-option';

export {
  GiftMessageInput,
  GiftMessagePreview,
  GiftMessageCompact,
} from './gift-message-input';
export type { GiftMessageInputProps } from './gift-message-input';

export {
  GiftReceiptOption,
  GiftReceiptPreview,
  HidePriceBadge,
} from './gift-receipt-option';
export type { GiftReceiptOptionProps } from './gift-receipt-option';

export {
  GiftOptionsSummary,
  GiftOptionsLineItem,
  GiftBadge,
  GiftOptionsDetail,
  calculateGiftOptionsFee,
} from './gift-options-summary';
export type { GiftOptionsSummaryProps } from './gift-options-summary';

// Optimized Product Image (Phase 10.1)
export {
  OptimizedProductImage,
  CartItemImage,
  MiniCartImage,
  OrderSummaryImage,
  OrderReviewImage,
  ProductImageSkeleton,
  ProductImageGrid,
  usePreloadProductImages,
  getBlurDataURL,
  getSolidPlaceholder,
  CHECKOUT_IMAGE_SIZES,
} from './optimized-product-image';
export type {
  OptimizedProductImageProps,
  CheckoutImageSize,
} from './optimized-product-image';

// Stock Validation (Phase 10.3)
export {
  StockValidation,
  StockStatusBadge,
  StockWarningBanner,
  OutOfStockModal,
  RealTimeStockIndicator,
} from './stock-validation';
export type {
  StockValidationProps,
  StockWarningBannerProps,
  OutOfStockModalProps,
  RealTimeStockIndicatorProps,
} from './stock-validation';

// Session Timeout (Phase 10.3)
export {
  SessionTimeoutWarning,
  SessionCountdown,
  SessionTimeoutBanner,
  ActivityTracker,
  useCheckoutSession,
} from './session-timeout';
export type {
  SessionTimeoutWarningProps,
  SessionCountdownProps,
  SessionTimeoutBannerProps,
  ActivityTrackerProps,
  UseCheckoutSessionConfig,
} from './session-timeout';

// Inline Field Error (Phase 10.2)
export {
  InlineFieldError,
  FieldErrorList,
  CompactError,
  ErrorShake,
} from './inline-field-error';
export type {
  InlineFieldErrorProps,
  FieldErrorListProps,
  FieldError,
  FieldErrorSeverity,
  ErrorSeverity,
  InlineError,
  CompactErrorProps,
  ErrorShakeProps,
} from './inline-field-error';
