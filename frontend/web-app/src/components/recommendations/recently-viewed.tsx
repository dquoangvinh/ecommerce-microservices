'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Card, CardContent } from '@/components/ui/card';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  useCarousel,
} from '@/components/ui/carousel';
import { useLocalRecentlyViewed, useTrackEvent } from '@/hooks/use-recommendations';
import { cn } from '@/lib/utils';

/** Format price Tiki-style: "175.000" (number only, no currency symbol). */
function formatPriceNumber(amount: number | string | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

/** Tiki-style chevron arrow button for the slider. */
function SliderArrow({
  direction,
  onClick,
  disabled,
}: {
  direction: 'prev' | 'next';
  onClick: () => void;
  disabled: boolean;
}) {
  if (disabled) return null;

  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  const positionClass = direction === 'prev'
    ? 'left-0 -translate-x-1/2'
    : 'right-0 translate-x-1/2';

  return (
    <button
      onClick={onClick}
      className={cn(
        'absolute top-1/2 -translate-y-1/2 z-10',
        'flex items-center justify-center',
        'h-8 w-8 rounded-full',
        'bg-background shadow-md',
        'text-primary hover:bg-accent transition-colors',
        'cursor-pointer',
        positionClass,
      )}
      aria-label={direction === 'prev' ? 'Previous' : 'Next'}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

/** Wrapper that consumes carousel context to render Tiki-style arrows. */
function SliderArrows() {
  const { scrollPrev, scrollNext, canScrollPrev, canScrollNext } = useCarousel();
  return (
    <>
      <SliderArrow direction="prev" onClick={scrollPrev} disabled={!canScrollPrev} />
      <SliderArrow direction="next" onClick={scrollNext} disabled={!canScrollNext} />
    </>
  );
}

interface RecentlyViewedProps {
  limit?: number;
  className?: string;
}

export function RecentlyViewed({
  limit = 12,
  className,
}: RecentlyViewedProps) {
  const t = useTranslations('recommendations');
  const { data: products, isLoading, error } = useLocalRecentlyViewed(limit);
  const trackEvent = useTrackEvent();

  const handleProductClick = (id: string) => {
    trackEvent.mutate({ productId: id, eventType: 'VIEW' });
  };

  if (isLoading) {
    return (
      <section className={className}>
        <Card className="rounded-lg shadow-none gap-0 py-0">
          <CardContent className="p-4">
            <Skeleton className="h-6 w-48 mb-3" />
            <div className="flex gap-2 pt-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="w-[163px] shrink-0">
                  <Skeleton className="aspect-square w-full" />
                  <div className="p-2 space-y-1">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>
    );
  }

  if (error || !products || products.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      {/* Outer section card — Tiki uses white bg + subtle border */}
      <Card className="rounded-lg shadow-none gap-0 py-0">
        <CardContent className="p-4">
          <h2 className="text-lg font-semibold">{t('recentlyViewed')}</h2>

          <div className="pt-3">
            <Carousel
              opts={{ align: 'start', dragFree: true }}
              className="w-full"
            >
              <CarouselContent className="-ml-2">
                {products.map((item) => {
                  const product = item.product;
                  if (!product) return null;

                  return (
                    <CarouselItem
                      key={item.productId}
                      className="pl-2 basis-[163px]"
                    >
                      {/* Individual product card — border like Tiki */}
                      <Card className="rounded-lg shadow-none gap-0 py-0 overflow-hidden hover:shadow-sm transition-shadow">
                        <Link
                          href={`/products/${product.slug}`}
                          onClick={() => handleProductClick(item.productId)}
                          className="group block"
                        >
                          {/* Image — NO rounded (Tiki style), square 1:1 */}
                          <div className="overflow-hidden bg-muted">
                            <AspectRatio ratio={1}>
                              {product.images?.[0]?.url ? (
                                <Image
                                  src={product.images[0].url}
                                  alt={product.name}
                                  fill
                                  className="object-cover transition-transform group-hover:scale-105"
                                  sizes="163px"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
                                  No image
                                </div>
                              )}
                            </AspectRatio>
                          </div>

                          {/* Product info — Tiki layout */}
                          <CardContent className="p-2">
                            <div className="flex flex-col gap-1">
                              {/* Name + Stars wrapper: fixed height 58px like Tiki */}
                              <div className="flex flex-col gap-1 h-[58px]">
                                <h3 className="text-sm line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                                  {product.name}
                                </h3>

                                {/* Star rating — 12px, #FFC400 / #DDDDE3 */}
                                {product.averageRating !== undefined && product.averageRating > 0 && (
                                  <div className="flex items-center gap-0.5">
                                    {Array.from({ length: 5 }).map((_, i) => (
                                      <Star
                                        key={i}
                                        className={cn(
                                          'h-3 w-3',
                                          i < Math.floor(product.averageRating!)
                                            ? 'fill-amber-400 text-amber-400'
                                            : 'fill-zinc-200 text-zinc-200'
                                        )}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Price — Tiki-style: "175.000" + superscript ₫ */}
                              <p className="font-semibold text-sm text-zinc-800">
                                {formatPriceNumber(product.price)}
                                <sup className="text-[10px] ml-px top-0">₫</sup>
                              </p>

                              {/* Delivery badge area (placeholder for future use) */}
                              <div className="min-h-[20px]" />
                            </div>
                          </CardContent>
                        </Link>
                      </Card>
                    </CarouselItem>
                  );
                })}
              </CarouselContent>

              {/* Tiki-style chevron arrows (flat, no bg circle from shadcn) */}
              <SliderArrows />
            </Carousel>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
