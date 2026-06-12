'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useSimilarProducts, useTrackEvent } from '@/hooks/use-recommendations';
import { cn, formatCurrency } from '@/lib/utils';
import type { SimilarProductWithDetails } from '@/types';

interface SimilarProductsProps {
  productId: string;
  limit?: number;
  className?: string;
}

export function SimilarProducts({
  productId,
  limit = 8,
  className,
}: SimilarProductsProps) {
  const t = useTranslations('recommendations');
  const { data: products, isLoading, error } = useSimilarProducts(productId, limit);
  const trackEvent = useTrackEvent();

  const handleProductClick = (id: string) => {
    trackEvent.mutate({ productId: id, eventType: 'VIEW' });
  };

  if (isLoading) {
    return (
      <section className={className}>
        <h2 className="text-lg font-semibold mb-3">{t('similarProducts')}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error || !products || products.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      <h2 className="text-lg font-semibold mb-3">{t('similarProducts')}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {products.map((item) => {
          const product = item.product;
          if (!product) return null;

          return (
            <Link
              key={item.productId}
              href={`/products/${product.slug}`}
              onClick={() => handleProductClick(item.productId)}
              className="group block"
            >
              <Card className="pt-0 overflow-hidden border-0 shadow-none hover:shadow-md transition-shadow">
                <CardContent className="p-0">
                  {/* Image */}
                  <div className="relative aspect-square overflow-hidden bg-muted rounded-md">
                    {product.images?.[0]?.url ? (
                      <Image
                        src={product.images[0].url}
                        alt={product.name}
                        fill
                        className="object-cover transition-transform group-hover:scale-105"
                        sizes="(max-width: 768px) 40vw, 140px"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground text-xs">
                        No image
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="px-1 py-2 space-y-1">
                    <h3 className="text-sm line-clamp-2 group-hover:text-primary transition-colors leading-tight">
                      {product.name}
                    </h3>

                    {/* Star rating */}
                    {product.averageRating !== undefined && product.averageRating > 0 && (
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              'h-3 w-3',
                              i < Math.floor(product.averageRating!)
                                ? 'fill-yellow-400 text-yellow-400'
                                : 'fill-muted text-muted'
                            )}
                          />
                        ))}
                      </div>
                    )}

                    {/* Price */}
                    <p className="font-semibold text-sm">
                      {formatCurrency(product.price, 'VND', 'vi-VN')}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
