'use client';

import Image from 'next/image';
import {
  Store,
  Star,
  Minus,
  Plus,
  ShoppingCart,
  Loader2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { StockIndicator } from './stock-indicator';
import { cn, formatCurrency } from '@/lib/utils';
import type { Product, ProductVariant } from '@/types';

interface PurchaseSidebarProps {
  product: Product;
  selectedVariant: ProductVariant | null;
  displayPrice: number;
  quantity: number;
  setQuantity: React.Dispatch<React.SetStateAction<number>>;
  maxQuantity: number;
  isOutOfStock: boolean;
  stockLoading: boolean;
  availableQuantity: number;
  isAddingToCart: boolean;
  isBuyingNow: boolean;
  onAddToCart: () => void;
  onBuyNow: () => void;
}

export function PurchaseSidebar({
  product,
  selectedVariant,
  displayPrice,
  quantity,
  setQuantity,
  maxQuantity,
  isOutOfStock,
  stockLoading,
  availableQuantity,
  isAddingToCart,
  isBuyingNow,
  onAddToCart,
  onBuyNow,
}: PurchaseSidebarProps) {
  const t = useTranslations('product');

  return (
    <div className="space-y-4">
      {/* Store branding */}
      <div className="flex items-center gap-3">
        <div className="relative h-10 w-10 shrink-0 rounded-full bg-primary/10 flex items-center justify-center">
          <Store className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-semibold text-sm">TechHub Store</p>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
            <span>4.8</span>
            <span className="text-muted-foreground/50">|</span>
            <span>{t('officialStore')}</span>
          </div>
        </div>
      </div>

      <Separator />

      {/* Selected variant display */}
      {selectedVariant && (
        <>
          <div className="flex items-center gap-3 rounded-md bg-muted/30 p-2.5">
            {selectedVariant.imageUrl && (
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-white border">
                <Image
                  src={selectedVariant.imageUrl}
                  alt={Object.values(selectedVariant.optionValues).join(', ')}
                  fill
                  className="object-contain p-0.5"
                  sizes="48px"
                />
              </div>
            )}
            <div className="text-sm min-w-0">
              <p className="font-medium truncate">
                {Object.values(selectedVariant.optionValues).join(', ')}
              </p>
              {selectedVariant.sku && (
                <p className="text-xs text-muted-foreground truncate">
                  SKU: {selectedVariant.sku}
                </p>
              )}
            </div>
          </div>
          <Separator />
        </>
      )}

      {/* Quantity selector */}
      <div className="space-y-2">
        <span className="text-sm font-medium">{t('quantity')}</span>
        <div className="flex items-center border rounded-md w-fit">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1 || isOutOfStock}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span
            className={cn(
              'w-12 text-center tabular-nums',
              isOutOfStock && 'text-red-500 line-through'
            )}
          >
            {quantity}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
            disabled={quantity >= maxQuantity || isOutOfStock}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {!stockLoading && availableQuantity > 0 && (
          <span className="text-xs text-muted-foreground">
            {t('itemsAvailable', { count: availableQuantity })}
          </span>
        )}
        {!stockLoading && isOutOfStock && (
          <StockIndicator available={0} variant="inline" />
        )}
      </div>

      <Separator />

      {/* Subtotal */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{t('subtotal')}</span>
        <span className="text-xl font-bold text-red-500">
          {formatCurrency(displayPrice * quantity, 'VND', 'vi-VN')}
        </span>
      </div>

      {/* Action buttons */}
      <div className="space-y-2.5">
        <Button
          size="lg"
          className="w-full bg-red-500 hover:bg-red-600 text-white"
          onClick={onBuyNow}
          disabled={isOutOfStock || isBuyingNow}
        >
          {isBuyingNow ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : null}
          {isOutOfStock ? t('outOfStock') : t('buyNow')}
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          onClick={onAddToCart}
          disabled={isOutOfStock || isAddingToCart}
        >
          {isAddingToCart ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <ShoppingCart className="mr-2 h-5 w-5" />
          )}
          {t('addToCart')}
        </Button>
      </div>

    </div>
  );
}
