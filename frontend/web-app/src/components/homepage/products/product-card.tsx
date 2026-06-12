'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Star, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProductData {
  id: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  soldCount?: number;
  badges?: Array<{
    text: string;
    variant: 'new' | 'hot' | 'sale' | 'bestseller';
  }>;
  inStock: boolean;
}

interface ProductCardProps {
  product: ProductData;
  onAddToCart?: (productId: string) => void;
  onQuickView?: (productId: string) => void;
  showQuickActions?: boolean;
  className?: string;
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(price);
}

export function ProductCard({
  product,
  className,
}: ProductCardProps) {
  const discountPercent = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  return (
    <Link href={`/products/${product.slug}`} className="block group h-full">
      <div
        className={cn(
          'h-full flex flex-col rounded-lg border overflow-hidden transition-shadow hover:shadow-md',
          !product.inStock && 'opacity-75',
          className
        )}
      >
        {/* Product Image */}
        <div className="relative aspect-square overflow-hidden bg-muted">
          {product.image ? (
            <Image
              src={product.image}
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
          {!product.inStock && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
              <span className="text-white font-medium">Hết hàng</span>
            </div>
          )}

          {/* Discount badge */}
          {discountPercent > 0 && (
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
            {product.rating > 0 && (
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      'h-3 w-3',
                      i < Math.floor(product.rating)
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'fill-muted text-muted'
                    )}
                  />
                ))}
                <span className="text-xs text-muted-foreground">
                  ({product.reviewCount})
                </span>
              </div>
            )}
          </div>

          {/* Price — always at bottom */}
          <div className="flex items-center gap-2 flex-wrap mt-auto pt-1.5">
            <span className="font-semibold text-red-500">
              {formatPrice(product.price)}
            </span>
            {product.originalPrice && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(product.originalPrice)}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
