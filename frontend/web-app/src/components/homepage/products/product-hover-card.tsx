'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ShoppingCart, Star, Check, X } from 'lucide-react';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type ProductData } from './product-card';

interface ProductHoverCardProps {
  product: ProductData;
  children: React.ReactNode;
  onAddToCart?: (productId: string) => void;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(price);
}

export function ProductHoverCard({
  product,
  children,
  onAddToCart,
  side = 'right',
  align = 'start',
}: ProductHoverCardProps) {
  const discountPercent = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToCart?.(product.id);
  };

  return (
    <HoverCard openDelay={300} closeDelay={100}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent
        side={side}
        align={align}
        className="w-80 p-0"
        sideOffset={8}
      >
        <div className="p-4">
          {/* Header with Image and Basic Info */}
          <div className="flex gap-4">
            <div className="relative w-24 h-24 shrink-0 rounded-lg overflow-hidden bg-muted">
              <Image
                src={product.image}
                alt={product.name}
                fill
                className="object-cover"
                sizes="96px"
              />
              {discountPercent > 0 && (
                <Badge className="absolute top-1 left-1 bg-red-500 hover:bg-red-500 text-white text-[10px] px-1.5 py-0.5">
                  -{discountPercent}%
                </Badge>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <Link
                href={`/products/${product.slug}`}
                className="text-sm font-medium line-clamp-2 hover:text-primary transition-colors"
              >
                {product.name}
              </Link>

              {/* Rating */}
              <div className="flex items-center gap-1 mt-1">
                <div className="flex items-center">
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
                </div>
                <span className="text-xs text-muted-foreground">
                  ({product.reviewCount})
                </span>
              </div>

              {/* Price */}
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-lg font-bold text-primary">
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

          <hr className="border-border my-3" />

          {/* Quick Specs */}
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              {product.inStock ? (
                <>
                  <Check className="h-4 w-4 text-green-500" />
                  <span className="text-green-600">Còn hàng</span>
                </>
              ) : (
                <>
                  <X className="h-4 w-4 text-red-500" />
                  <span className="text-red-600">Hết hàng</span>
                </>
              )}
            </div>
            {product.soldCount !== undefined && product.soldCount > 0 && (
              <div className="text-muted-foreground">
                Đã bán: {product.soldCount.toLocaleString('vi-VN')} sản phẩm
              </div>
            )}
          </div>

          <hr className="border-border my-3" />

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              className="flex-1 gap-2"
              size="sm"
              onClick={handleAddToCart}
              disabled={!product.inStock}
            >
              <ShoppingCart className="h-4 w-4" />
              Thêm vào giỏ
            </Button>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
