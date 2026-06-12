'use client';

import { cn } from '@/lib/utils';
import { ProductCard, type ProductData } from './product-card';
import { ProductHoverCard } from './product-hover-card';
import { ProductGridSkeleton } from './product-card-skeleton';

interface ProductGridProps {
  products: ProductData[];
  onAddToCart?: (productId: string) => void;

  onQuickView?: (productId: string) => void;
  showHoverCard?: boolean;
  isLoading?: boolean;
  className?: string;
}

export function ProductGrid({
  products,
  onAddToCart,

  onQuickView,
  showHoverCard = true,
  isLoading = false,
  className,
}: ProductGridProps) {
  if (isLoading) {
    return <ProductGridSkeleton />;
  }

  if (products.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <p>Không có sản phẩm</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4',
        className
      )}
    >
      {products.map((product) => (
        showHoverCard ? (
          <ProductHoverCard
            key={product.id}
            product={product}
            onAddToCart={onAddToCart}

          >
            <div>
              <ProductCard
                product={product}
                onAddToCart={onAddToCart}
    
                onQuickView={onQuickView}
                showQuickActions={false}
              />
            </div>
          </ProductHoverCard>
        ) : (
          <ProductCard
            key={product.id}
            product={product}
            onAddToCart={onAddToCart}

            onQuickView={onQuickView}
          />
        )
      ))}
    </div>
  );
}
