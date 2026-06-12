'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import { Gift, Check, Sparkles } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getShimmerDataURL } from '@/components/ui/optimized-image';
import { cn, formatCurrency, badgeClasses } from '@/lib/utils';

export interface GiftWrapStyle {
  id: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  previewUrl?: string;
  /** Whether this style is popular/recommended */
  isPopular?: boolean;
  /** Whether this style is available */
  isAvailable?: boolean;
}

export interface GiftWrapOptionProps {
  /** Whether gift wrap is selected */
  checked: boolean;
  /** Callback when gift wrap selection changes */
  onCheckedChange: (checked: boolean) => void;
  /** Currently selected style ID */
  selectedStyleId?: string;
  /** Callback when style changes */
  onStyleChange?: (styleId: string, price: number) => void;
  /** Available gift wrap styles */
  styles?: GiftWrapStyle[];
  /** Default price if no styles provided */
  defaultPrice?: number;
  /** Whether the option is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
}

// Default gift wrap styles for Vietnam market
const DEFAULT_GIFT_WRAP_STYLES: GiftWrapStyle[] = [
  {
    id: 'standard',
    name: 'Goi qua co ban',
    description: 'Giay goi mau do/vang truyen thong',
    price: 15000,
    imageUrl: '/images/gift-wrap/standard.jpg',
    isAvailable: true,
  },
  {
    id: 'premium',
    name: 'Goi qua cao cap',
    description: 'Hop qua voi ruy-bang va thiep',
    price: 35000,
    imageUrl: '/images/gift-wrap/premium.jpg',
    isPopular: true,
    isAvailable: true,
  },
  {
    id: 'deluxe',
    name: 'Goi qua dac biet',
    description: 'Hop qua sang trong kem hoa kho',
    price: 65000,
    imageUrl: '/images/gift-wrap/deluxe.jpg',
    isAvailable: true,
  },
];

/**
 * GiftWrapOption Component
 * Allows customers to select gift wrapping for their order
 */
export function GiftWrapOption({
  checked,
  onCheckedChange,
  selectedStyleId,
  onStyleChange,
  styles = DEFAULT_GIFT_WRAP_STYLES,
  defaultPrice = 15000,
  disabled = false,
  className,
}: GiftWrapOptionProps) {
  const [showStylePicker, setShowStylePicker] = useState(false);

  const availableStyles = useMemo(
    () => styles.filter((s) => s.isAvailable !== false),
    [styles]
  );

  const selectedStyle = useMemo(
    () =>
      availableStyles.find((s) => s.id === selectedStyleId) ||
      availableStyles[0],
    [availableStyles, selectedStyleId]
  );

  const currentPrice = selectedStyle?.price ?? defaultPrice;

  const handleCheckedChange = (isChecked: boolean) => {
    onCheckedChange(isChecked);
    // Auto-select first style if none selected
    if (isChecked && !selectedStyleId && availableStyles.length > 0) {
      onStyleChange?.(availableStyles[0].id, availableStyles[0].price);
    }
  };

  const handleStyleSelect = (styleId: string) => {
    const style = availableStyles.find((s) => s.id === styleId);
    if (style) {
      onStyleChange?.(style.id, style.price);
    }
  };

  // Single style mode (no selection needed)
  if (availableStyles.length <= 1) {
    return (
      <div className={cn('space-y-2', className)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Checkbox
              id="gift-wrap"
              checked={checked}
              onCheckedChange={handleCheckedChange}
              disabled={disabled}
            />
            <label
              htmlFor="gift-wrap"
              className="text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <span>Goi qua</span>
            </label>
          </div>
          <span className="text-sm font-medium text-primary">
            +{formatCurrency(currentPrice)}
          </span>
        </div>

        {checked && selectedStyle && (
          <div className="ml-7 p-3 rounded-lg bg-muted/50 text-sm">
            <p className="font-medium">{selectedStyle.name}</p>
            {selectedStyle.description && (
              <p className="text-muted-foreground text-xs mt-0.5">
                {selectedStyle.description}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // Multiple styles mode with selection
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Checkbox
            id="gift-wrap"
            checked={checked}
            onCheckedChange={handleCheckedChange}
            disabled={disabled}
          />
          <label
            htmlFor="gift-wrap"
            className="text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <span>Goi qua</span>
          </label>
        </div>
        <span className="text-sm font-medium text-primary">
          +{formatCurrency(currentPrice)}
        </span>
      </div>

      {checked && (
        <div className="ml-7 space-y-3">
          {/* Selected style preview */}
          {selectedStyle && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              {selectedStyle.imageUrl && (
                <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-md bg-muted">
                  <Image
                    src={selectedStyle.imageUrl}
                    alt={selectedStyle.name}
                    fill
                    className="object-cover"
                    sizes="48px"
                    placeholder="blur"
                    blurDataURL={getShimmerDataURL(48, 48)}
                  />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm">{selectedStyle.name}</p>
                  {selectedStyle.isPopular && (
                    <span className={cn(badgeClasses("secondary"), "text-[10px] px-1.5 py-0")}>
                      <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                      Pho bien
                    </span>
                  )}
                </div>
                {selectedStyle.description && (
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedStyle.description}
                  </p>
                )}
              </div>
              <Dialog open={showStylePicker} onOpenChange={setShowStylePicker}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0"
                    disabled={disabled}
                  >
                    Doi kieu
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Gift className="h-5 w-5 text-primary" />
                      Chon kieu goi qua
                    </DialogTitle>
                  </DialogHeader>
                  <GiftWrapStylePicker
                    styles={availableStyles}
                    selectedId={selectedStyleId}
                    onSelect={(id) => {
                      handleStyleSelect(id);
                      setShowStylePicker(false);
                    }}
                  />
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Gift wrap style picker dialog content
 */
function GiftWrapStylePicker({
  styles,
  selectedId,
  onSelect,
}: {
  styles: GiftWrapStyle[];
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div role="radiogroup" className="space-y-3">
      {styles.map((style) => (
        <label
          key={style.id}
          className={cn(
            'flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all',
            'hover:border-primary/50 hover:bg-muted/50',
            selectedId === style.id &&
              'border-primary bg-primary/5 ring-1 ring-primary/20'
          )}
        >
          <input
            type="radio"
            name="gift-wrap-style"
            value={style.id}
            checked={selectedId === style.id}
            onChange={() => onSelect(style.id)}
            className="size-4 shrink-0 appearance-none rounded-full border border-input shadow-xs checked:border-[5px] checked:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
          />

          {style.imageUrl && (
            <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md bg-muted">
              <Image
                src={style.imageUrl}
                alt={style.name}
                fill
                className="object-cover"
                sizes="64px"
                placeholder="blur"
                blurDataURL={getShimmerDataURL(64, 64)}
              />
              {style.isPopular && (
                <span
                  className={cn(badgeClasses(), "absolute -top-1 -right-1 text-[9px] px-1 py-0 bg-amber-500 hover:bg-amber-500")}
                >
                  Hot
                </span>
              )}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{style.name}</p>
              <span className="text-sm font-bold text-primary">
                {formatCurrency(style.price)}
              </span>
            </div>
            {style.description && (
              <p className="text-sm text-muted-foreground mt-0.5">
                {style.description}
              </p>
            )}
          </div>

          {selectedId === style.id && (
            <Check className="h-5 w-5 text-primary flex-shrink-0" />
          )}
        </label>
      ))}
    </div>
  );
}

/**
 * Compact gift wrap preview for order summary
 */
export function GiftWrapPreview({
  style,
  className,
}: {
  style: GiftWrapStyle;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2 text-sm', className)}>
      <Gift className="h-4 w-4 text-primary" />
      <span>{style.name}</span>
      <span className="text-muted-foreground">
        ({formatCurrency(style.price)})
      </span>
    </div>
  );
}
