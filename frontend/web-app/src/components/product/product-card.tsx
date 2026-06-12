'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Star, Truck, BadgeCheck, Zap } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { getShimmerDataURL, RESPONSIVE_SIZES } from '@/components/ui/optimized-image';
import type { Product } from '@/types';
import { config } from '@/config';
import { SPRINGS, DURATIONS, EASINGS } from '@/lib/animations';
import { cn, badgeClasses } from '@/lib/utils';
import { StockIndicator } from '@/components/product/stock-indicator';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const prefersReducedMotion = useReducedMotion();

  const primaryImage = product.images?.find((img) => img.primary) || product.images?.[0];
  const imageUrl = primaryImage?.url || config.images.productFallback;

  const discountPercentage = product.compareAtPrice
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : 0;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(price);
  };

  const formatSoldCount = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toString();
  };

  // Animation variants
  const cardVariants = {
    rest: { scale: 1, y: 0 },
    hover: { scale: 1.02, y: -4, transition: SPRINGS.stiff },
    tap: { scale: 0.98, transition: { duration: DURATIONS.instant } },
  };

  const imageVariants = {
    rest: { scale: 1 },
    hover: { scale: 1.08, transition: { duration: DURATIONS.slow, ease: EASINGS.easeOut } },
  };

  const CardWrapper = prefersReducedMotion ? 'div' : motion.div;
  const cardProps = prefersReducedMotion
    ? {}
    : { initial: 'rest', whileHover: 'hover', whileTap: 'tap', variants: cardVariants };

  return (
    <CardWrapper {...cardProps} data-testid="product-card" data-product-id={product.id}>
      <div className={cn("bg-card text-card-foreground flex flex-col rounded-lg border shadow-sm", "group overflow-hidden h-full flex flex-col bg-background hover:shadow-md transition-shadow")}>
        {/* Image Section */}
        <div className="relative aspect-square overflow-hidden">
          <Link href={`/products/${product.slug}`} className="block h-full w-full">
            {prefersReducedMotion ? (
              <Image
                src={imageUrl}
                alt={product.name}
                fill
                className="object-cover"
                sizes={RESPONSIVE_SIZES.productCard}
                placeholder="blur"
                blurDataURL={getShimmerDataURL()}
                loading="lazy"
              />
            ) : (
              <motion.div className="h-full w-full" variants={imageVariants}>
                <Image
                  src={imageUrl}
                  alt={product.name}
                  fill
                  className="object-cover"
                  sizes={RESPONSIVE_SIZES.productCard}
                  placeholder="blur"
                  blurDataURL={getShimmerDataURL()}
                  loading="lazy"
                />
              </motion.div>
            )}
          </Link>

          {/* Badges on Image - Top Left */}
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {discountPercentage > 0 && (
              <span className={cn(badgeClasses(), "bg-red-500 hover:bg-red-500 text-white text-xs font-bold px-1.5 py-0.5")}>
                -{discountPercentage}%
              </span>
            )}
            {product.expressDelivery && (
              <span className={cn(badgeClasses(), "bg-primary hover:bg-primary text-primary-foreground text-[10px] font-medium px-1.5 py-0.5 flex items-center gap-0.5")}>
                <Zap className="h-2.5 w-2.5" />
                NOW
              </span>
            )}
            {product.stockQuantity !== undefined && product.stockQuantity > 0 && product.stockQuantity <= 5 && (
              <StockIndicator
                available={product.stockQuantity}
                variant="badge"
                showIcon={false}
              />
            )}
          </div>

        </div>

        {/* Content Section — Tiki order: Price → Name → Rating+Sold */}
        <div className="px-3 pb-3 flex-1 flex flex-col">
          {/* Price Section (top, like Tiki) */}
          <div className="mb-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold text-red-500">
                {formatPrice(product.price)}
              </span>
              {discountPercentage > 0 && (
                <span className="text-[11px] font-semibold text-red-500 bg-red-50 px-1 rounded">
                  -{discountPercentage}%
                </span>
              )}
            </div>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-[11px] text-muted-foreground line-through">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>

          {/* Product Name */}
          <Link href={`/products/${product.slug}`} className="flex-1">
            <h3 className="text-sm font-normal line-clamp-2 hover:text-primary transition-colors leading-snug">
              {product.name}
            </h3>
          </Link>

          {/* Rating & Sold (bottom, like Tiki) */}
          <div className="flex items-center gap-1.5 mt-auto pt-2 text-xs text-muted-foreground">
            {product.averageRating !== undefined && product.averageRating > 0 && (
              <div className="flex items-center gap-0.5">
                <span className="text-foreground">{product.averageRating.toFixed(1)}</span>
                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
              </div>
            )}
            {product.soldCount !== undefined && product.soldCount > 0 && (
              <>
                <span className="text-border">|</span>
                <span>Đã bán {formatSoldCount(product.soldCount)}</span>
              </>
            )}
          </div>

          {/* Badges Row */}
          {(product.isAuthentic || product.freeShipping) && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {product.isAuthentic && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-primary font-medium">
                  <BadgeCheck className="h-3 w-3" />
                  Chính hãng
                </span>
              )}
              {product.freeShipping && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-green-600 font-medium">
                  <Truck className="h-3 w-3" />
                  Freeship
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </CardWrapper>
  );
}
