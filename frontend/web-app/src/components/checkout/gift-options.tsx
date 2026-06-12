'use client';

import { useState, useCallback } from 'react';
import { Gift, ChevronDown } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { GiftWrapOption, GiftWrapStyle } from './gift-wrap-option';
import { GiftMessageInput } from './gift-message-input';
import { GiftReceiptOption } from './gift-receipt-option';
import { cn, formatCurrency } from '@/lib/utils';

export interface GiftOptionsData {
  /** Whether this order is a gift */
  isGift: boolean;
  /** Selected gift wrap style ID */
  giftWrapStyleId?: string;
  /** Whether gift wrap is added */
  hasGiftWrap: boolean;
  /** Gift wrap price */
  giftWrapPrice: number;
  /** Gift message */
  giftMessage: string;
  /** Whether to hide price on receipt */
  hidePrice: boolean;
}

export interface GiftOptionsProps {
  /** Current gift options data */
  value: GiftOptionsData;
  /** Callback when gift options change */
  onChange: (data: GiftOptionsData) => void;
  /** Available gift wrap styles */
  giftWrapStyles?: GiftWrapStyle[];
  /** Default gift wrap price if no styles provided */
  defaultGiftWrapPrice?: number;
  /** Maximum characters for gift message */
  maxMessageLength?: number;
  /** Whether gift options are disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Card variant for styling */
  variant?: 'card' | 'section' | 'inline';
}

/**
 * GiftOptions Component
 * Main gift options component that combines all gift-related options
 */
export function GiftOptions({
  value,
  onChange,
  giftWrapStyles,
  defaultGiftWrapPrice = 15000,
  maxMessageLength = 200,
  disabled = false,
  className,
  variant = 'card',
}: GiftOptionsProps) {
  const [isExpanded, setIsExpanded] = useState(value.isGift);

  const handleIsGiftChange = useCallback(
    (checked: boolean) => {
      setIsExpanded(checked);
      onChange({
        ...value,
        isGift: checked,
        // Reset options when unchecking
        ...(checked ? {} : {
          hasGiftWrap: false,
          giftWrapStyleId: undefined,
          giftWrapPrice: 0,
          giftMessage: '',
          hidePrice: false,
        }),
      });
    },
    [value, onChange]
  );

  const handleGiftWrapChange = useCallback(
    (hasWrap: boolean, styleId?: string, price?: number) => {
      onChange({
        ...value,
        hasGiftWrap: hasWrap,
        giftWrapStyleId: styleId,
        giftWrapPrice: hasWrap ? (price ?? defaultGiftWrapPrice) : 0,
      });
    },
    [value, onChange, defaultGiftWrapPrice]
  );

  const handleMessageChange = useCallback(
    (message: string) => {
      onChange({
        ...value,
        giftMessage: message,
      });
    },
    [value, onChange]
  );

  const handleHidePriceChange = useCallback(
    (hidePrice: boolean) => {
      onChange({
        ...value,
        hidePrice,
      });
    },
    [value, onChange]
  );

  const content = (
    <>
      {/* Is Gift Checkbox */}
      <div className="flex items-center gap-3">
        <Checkbox
          id="is-gift"
          checked={value.isGift}
          onCheckedChange={handleIsGiftChange}
          disabled={disabled}
        />
        <label
          htmlFor="is-gift"
          className="text-sm font-medium flex items-center gap-2 cursor-pointer"
        >
          <Gift className="h-4 w-4 text-primary" />
          <span>Day la qua tang</span>
        </label>
      </div>

      {/* Expandable gift options */}
      <Collapsible open={isExpanded && value.isGift}>
        <CollapsibleContent className="overflow-hidden data-[state=open]:animate-slide-up">
          <div className="mt-4 space-y-4 pl-7 border-l-2 border-primary/20 ml-2">
            {/* Gift Wrap Option */}
            <GiftWrapOption
              checked={value.hasGiftWrap}
              onCheckedChange={(checked) =>
                handleGiftWrapChange(checked, value.giftWrapStyleId)
              }
              selectedStyleId={value.giftWrapStyleId}
              onStyleChange={(styleId, price) =>
                handleGiftWrapChange(value.hasGiftWrap, styleId, price)
              }
              styles={giftWrapStyles}
              defaultPrice={defaultGiftWrapPrice}
              disabled={disabled}
            />

            {/* Gift Message */}
            <GiftMessageInput
              value={value.giftMessage}
              onChange={handleMessageChange}
              maxLength={maxMessageLength}
              disabled={disabled}
            />

            {/* Hide Price Option */}
            <GiftReceiptOption
              checked={value.hidePrice}
              onCheckedChange={handleHidePriceChange}
              disabled={disabled}
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </>
  );

  if (variant === 'inline') {
    return <div className={cn('space-y-2', className)}>{content}</div>;
  }

  if (variant === 'section') {
    return (
      <div className={cn('space-y-4', className)}>
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Tuy chon qua tang</h3>
        </div>
        {content}
      </div>
    );
  }

  return (
    <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "overflow-hidden", className)}>
      <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 pb-3">
        <div className="leading-none font-semibold flex items-center gap-2 text-base">
          <Gift className="h-5 w-5 text-primary" />
          Tuy chon qua tang
        </div>
      </div>
      <div className="px-6">{content}</div>
    </div>
  );
}

/**
 * Collapsible gift options for checkout flow
 */
export function GiftOptionsCollapsible({
  value,
  onChange,
  giftWrapStyles,
  defaultGiftWrapPrice = 15000,
  maxMessageLength = 200,
  disabled = false,
  className,
}: Omit<GiftOptionsProps, 'variant'>) {
  const [isOpen, setIsOpen] = useState(value.isGift);

  const totalGiftFee = value.hasGiftWrap ? value.giftWrapPrice : 0;

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className={cn('rounded-lg border', className)}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between p-4 hover:bg-muted/50 transition-colors"
          disabled={disabled}
        >
          <div className="flex items-center gap-3">
            <Gift className="h-5 w-5 text-primary" />
            <div className="text-left">
              <p className="font-medium">Tuy chon qua tang</p>
              {value.isGift && (
                <p className="text-sm text-muted-foreground">
                  {value.hasGiftWrap && `Goi qua: ${formatCurrency(value.giftWrapPrice)}`}
                  {value.hasGiftWrap && value.giftMessage && ' | '}
                  {value.giftMessage && 'Co loi nhan'}
                  {(value.hasGiftWrap || value.giftMessage) && value.hidePrice && ' | '}
                  {value.hidePrice && 'An gia'}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {totalGiftFee > 0 && (
              <span className="text-sm font-medium text-primary">
                +{formatCurrency(totalGiftFee)}
              </span>
            )}
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform',
                isOpen && 'rotate-180'
              )}
            />
          </div>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=open]:animate-slide-up">
        <div className="border-t p-4">
          <GiftOptions
            value={value}
            onChange={onChange}
            giftWrapStyles={giftWrapStyles}
            defaultGiftWrapPrice={defaultGiftWrapPrice}
            maxMessageLength={maxMessageLength}
            disabled={disabled}
            variant="inline"
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * Create default/empty gift options data
 */
export function createDefaultGiftOptions(): GiftOptionsData {
  return {
    isGift: false,
    giftWrapStyleId: undefined,
    hasGiftWrap: false,
    giftWrapPrice: 0,
    giftMessage: '',
    hidePrice: false,
  };
}
