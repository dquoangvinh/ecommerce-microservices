'use client';

import { useEffect, useState } from 'react';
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
import { useSession } from 'next-auth/react';
import { useTrendingProducts, usePersonalizedRecommendations, useTrackEvent } from '@/hooks/use-recommendations';
import { cn } from '@/lib/utils';
import type { TrendingProductWithDetails } from '@/types';

interface TrendingProductsProps {
  limit?: number;
  categoryId?: string;
  title?: string;
  className?: string;
  /** When true, use personalized recommendations for logged-in users, fallback to trending */
  usePersonalized?: boolean;
}

const ITEM_BASIS = 'basis-1/2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6';

function formatPrice(price: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(price);
}

function RatingStars({ rating, reviewCount }: { rating?: number; reviewCount?: number }) {
  if (!rating || rating <= 0) return null;
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            'w-3 h-3',
            i < Math.round(rating) ? 'fill-yellow-400 text-yellow-400' : 'fill-muted text-muted',
          )}
        />
      ))}
      {reviewCount != null && reviewCount > 0 && (
        <span className="text-xs text-muted-foreground ml-0.5">({reviewCount})</span>
      )}
    </div>
  );
}

export function TrendingProducts({
  limit = 8,
  categoryId,
  title,
  className = '',
  usePersonalized = false,
}: TrendingProductsProps) {
  // Gate personalization on mount: useSession() differs between server
  // (unauthenticated) and client (authenticated after login) → hydration
  // mismatch. Keep server + first client render non-personalized, then
  // switch after hydration.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { status } = useSession();
  const isLoggedIn = status === 'authenticated';
  const shouldPersonalize = mounted && usePersonalized && isLoggedIn;

  const trending = useTrendingProducts(shouldPersonalize ? 0 : limit, categoryId);
  const personalized = usePersonalizedRecommendations(shouldPersonalize ? limit : 0);

  // Pick data source: personalized if available, fallback to trending
  const activeQuery = shouldPersonalize && personalized.data?.length
    ? personalized
    : trending;

  const products = shouldPersonalize && personalized.data?.length
    ? personalized.data.map(item => ({
        productId: item.productId,
        score: item.score ?? 0,
        reason: item.reason,
        product: item.product,
      }))
    : (trending.data ?? []);
  const isLoading = activeQuery.isLoading;
  const error = activeQuery.error;

  const resolvedTitle = title ?? (shouldPersonalize && personalized.data?.length ? 'Dành cho bạn' : 'Gợi ý hôm nay');

  const trackEvent = useTrackEvent();

  const handleProductClick = (productId: string) => {
    trackEvent.mutate({
      productId,
      eventType: 'VIEW',
    });
  };

  if (isLoading) {
    return (
      <section className={cn('py-6', className)}>
        <div className="bg-card text-card-foreground rounded-xl py-6 shadow-sm">
          <h2 className="text-lg font-semibold px-6 mb-4">{resolvedTitle}</h2>
          <div className="flex gap-3 overflow-hidden px-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={cn('min-w-0 shrink-0', ITEM_BASIS)}>
                <div className="rounded-lg border overflow-hidden">
                  <Skeleton className="aspect-square w-full" />
                  <div className="p-3 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (error || !products || products.length === 0) {
    return null;
  }

  return (
    <section className={cn('py-6', className)}>
      <div className="bg-card text-card-foreground rounded-xl py-6 shadow-sm">
        <h2 className="text-lg font-semibold px-6 mb-4">{resolvedTitle}</h2>
        <div className="relative px-6">
          <Carousel opts={{ align: 'start', dragFree: true }}>
            <CarouselContent className="-ml-3">
              {products.map((item) => {
                const product = item.product;
                if (!product) return null;

                const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                const discountPercent = hasDiscount
                  ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
                  : 0;

                return (
                  <CarouselItem key={item.productId} className={cn('pl-3', ITEM_BASIS)}>
                    <Link
                      href={`/products/${product.slug}`}
                      onClick={() => handleProductClick(item.productId)}
                      className="group h-full flex flex-col rounded-lg border overflow-hidden hover:shadow-md transition-shadow"
                    >
                      {/* Thumbnail */}
                      <div className="relative aspect-square overflow-hidden bg-muted">
                        {product.images?.[0]?.url ? (
                          <Image
                            src={product.images[0].url}
                            alt={product.name}
                            fill
                            className="object-cover transition-transform group-hover:scale-105"
                            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <Package className="w-8 h-8" />
                          </div>
                        )}
                        {/* Discount badge */}
                        {hasDiscount && (
                          <span className="absolute top-2 right-2 bg-red-500 text-white text-xs font-medium px-1.5 py-0.5 rounded">
                            -{discountPercent}%
                          </span>
                        )}
                      </div>

                      {/* Product info */}
                      <div className="p-3 flex flex-col flex-1">
                        <h3 className="font-medium text-sm line-clamp-2 min-h-[2.5rem] group-hover:text-primary transition-colors">
                          {product.name}
                        </h3>

                        {/* Rating */}
                        <div className="min-h-[1.25rem] mt-1.5">
                          <RatingStars rating={(product as any).rating} reviewCount={(product as any).reviewCount} />
                        </div>

                        {/* Price — always at bottom */}
                        <div className="flex items-center gap-2 flex-wrap mt-auto pt-1.5">
                          <span className="font-semibold text-red-500">
                            {formatPrice(product.price)}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs text-muted-foreground line-through">
                              {formatPrice(product.compareAtPrice!)}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
            <CarouselPrevious className="-left-3 top-1/2 -translate-y-1/2 h-8 w-8 bg-background/80 hover:bg-background shadow-md disabled:hidden" />
            <CarouselNext className="-right-3 top-1/2 -translate-y-1/2 h-8 w-8 bg-background/80 hover:bg-background shadow-md disabled:hidden" />
          </Carousel>
        </div>
      </div>
    </section>
  );
}
