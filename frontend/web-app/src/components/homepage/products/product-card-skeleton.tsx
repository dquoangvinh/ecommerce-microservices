import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface ProductCardSkeletonProps {
  className?: string;
}

export function ProductCardSkeleton({ className }: ProductCardSkeletonProps) {
  return (
    <div className={cn('rounded-lg border overflow-hidden', className)}>
      <Skeleton className="aspect-square w-full" />
      <div className="p-3 space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

const ITEM_BASIS = 'basis-1/2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6';

// Carousel skeleton for homepage sections
interface ProductCarouselSkeletonProps {
  count?: number;
  className?: string;
}

export function ProductCarouselSkeleton({
  count = 6,
  className,
}: ProductCarouselSkeletonProps) {
  return (
    <div className={cn('flex gap-3 overflow-hidden', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={cn('min-w-0 shrink-0', ITEM_BASIS)}>
          <ProductCardSkeleton />
        </div>
      ))}
    </div>
  );
}

// Keep GridSkeleton for backwards compatibility (used in loading.tsx, products page)
interface ProductGridSkeletonProps {
  count?: number;
  className?: string;
}

export function ProductGridSkeleton({
  count = 6,
  className,
}: ProductGridSkeletonProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4',
        className
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
