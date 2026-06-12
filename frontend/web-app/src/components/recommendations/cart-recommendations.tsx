'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';

import { Skeleton } from '@/components/ui/skeleton';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from '@/components/ui/carousel';
import { Star, Package } from 'lucide-react';
import { toast } from 'sonner';
import { useCartRecommendations, useTrackEvent } from '@/hooks/use-recommendations';
import { useCart } from '@/hooks/use-cart';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import type { Product } from '@/types';

/** Tiki-style price: "40.000" + superscript ₫ */
function formatPriceNumber(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function RatingStars({ rating }: { rating?: number }) {
  if (!rating || rating <= 0) return null;
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} sao`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={cn(
            'h-3 w-3',
            i < Math.round(rating)
              ? 'fill-amber-400 text-amber-400'
              : 'fill-zinc-200 text-zinc-200',
          )}
        />
      ))}
    </div>
  );
}

interface CartRecommendationsProps {
  className?: string;
}

export function CartRecommendations({ className }: CartRecommendationsProps) {
  const t = useTranslations('recommendations');
  const { items, addItem } = useCart();
  const productIds = useMemo(() => items.map((item) => item.productId), [items]);

  const {
    data: recommendations,
    isLoading,
  } = useCartRecommendations(productIds, 8);

  const trackEvent = useTrackEvent();

  const handleAddToCart = (product: Product) => {
    addItem({
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      productImage: product.images?.[0]?.url,
      sku: product.sku,
      price: product.price,
      quantity: 1,
    });
    toast.success(t('addedToCart', { name: product.name }));
    trackEvent.mutate({ productId: product.id, eventType: 'ADD_TO_CART' });
  };

  const handleProductClick = (productId: string) => {
    trackEvent.mutate({ productId, eventType: 'VIEW' });
  };

  // Don't show if cart is empty
  if (items.length === 0) return null;

  if (isLoading) {
    return (
      <section className={className}>
        <div className="bg-white rounded-lg shadow-sm p-4">
          <Skeleton className="h-5 w-40 mb-3" />
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="w-[163px] shrink-0">
                <Skeleton className="aspect-square w-full" />
                <div className="mt-2 space-y-1.5">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!recommendations || recommendations.length === 0) return null;

  return (
    <section className={className}>
      <div className="bg-white rounded-lg shadow-sm p-4">
        <h2 className="text-base font-semibold mb-3">{t('boughtTogether')}</h2>

        <div className="relative">
          <Carousel opts={{ align: 'start', dragFree: true }}>
            <CarouselContent className="-ml-2">
              {recommendations.map((item) => {
                const product = item.product;
                if (!product) return null;

                const hasDiscount =
                  product.compareAtPrice && product.compareAtPrice > product.price;
                const discountPercent = hasDiscount
                  ? Math.round(
                      ((product.compareAtPrice! - product.price) /
                        product.compareAtPrice!) *
                        100,
                    )
                  : 0;

                return (
                  <CarouselItem
                    key={item.productId}
                    className="pl-2 basis-[163px]"
                  >
                    <div className="flex flex-col h-full border border-[rgb(235,235,240)] rounded-lg overflow-hidden bg-white hover:shadow-[0_0_20px_rgba(0,0,0,0.1)] hover:z-10 transition-shadow cursor-pointer">
                      {/* Image */}
                      <Link
                        href={`/products/${product.slug}`}
                        onClick={() => handleProductClick(item.productId)}
                        className="block"
                      >
                        <div className="relative aspect-square overflow-hidden bg-muted">
                          {product.images?.[0]?.url ? (
                            <Image
                              src={product.images[0].url}
                              alt={product.name}
                              fill
                              className="object-cover"
                              sizes="163px"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                              <Package className="w-8 h-8" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                      </Link>

                      {/* Product info — Tiki ePleYc: padding 8px, gap 4px, flex 1 */}
                      <div className="p-2 flex flex-col flex-1 gap-1">
                        {/* Name: 12px, line-clamp-2, 150% line-height */}
                        <Link
                          href={`/products/${product.slug}`}
                          onClick={() => handleProductClick(item.productId)}
                        >
                          <h3 className="text-xs leading-[150%] line-clamp-2 text-[rgb(39,39,42)] m-0 break-words">
                            {product.name}
                          </h3>
                        </Link>
                        <RatingStars rating={product.averageRating} />

                        {/* Price — Tiki jVbBhv: 16px/600 */}
                        <div>
                          <p className="text-base font-semibold text-[rgb(255,66,78)] leading-[150%] m-0">
                            {formatPriceNumber(product.price)}
                            <sup>₫</sup>
                          </p>
                          {hasDiscount && (
                            <div className="flex items-center gap-1 h-[18px]">
                              <span className="bg-[rgb(245,245,250)] rounded-lg px-1 text-xs font-medium leading-[150%]">
                                -{discountPercent}%
                              </span>
                              <span className="text-[10px] text-[rgb(128,128,137)] line-through leading-[150%]">
                                {formatPriceNumber(product.compareAtPrice!)}<sup>₫</sup>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* "Thêm vào giỏ" button — Tiki dtdCMI: blue border, 12px text */}
                        <div className="mt-auto pt-[6px] border-t border-[rgb(235,235,240)]">
                          <button
                            className="w-full flex items-center justify-center self-stretch py-[3px] px-3 text-xs font-normal leading-[150%] border border-[#0a68ff] rounded text-[#0a68ff] hover:bg-blue-50 transition-colors cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); handleAddToCart(product); }}
                            aria-label={t('addToCartLabel', { name: product.name })}
                          >
                            {t('addToCart')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
            <CarouselPrevious className="-left-3 top-1/3 -translate-y-1/2 h-8 w-8 bg-background/80 hover:bg-background shadow-md disabled:hidden" />
            <CarouselNext className="-right-3 top-1/3 -translate-y-1/2 h-8 w-8 bg-background/80 hover:bg-background shadow-md disabled:hidden" />
          </Carousel>
        </div>
      </div>
    </section>
  );
}
