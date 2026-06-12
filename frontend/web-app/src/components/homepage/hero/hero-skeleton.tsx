import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface HeroSkeletonProps {
  className?: string;
}

/**
 * Loading skeleton matching the Tiki-style banner carousel (2-column grid)
 */
export function HeroSkeleton({ className }: HeroSkeletonProps) {
  return (
    <div className={cn('w-full', className)}>
      {/* Banner grid skeleton */}
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="aspect-[16/9] rounded-lg" />
        <Skeleton className="aspect-[16/9] rounded-lg" />
      </div>

      {/* Dot pagination skeleton */}
      <div className="flex justify-center items-center gap-1 mt-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={i}
            className={cn('h-[2px] rounded-full', i === 0 ? 'w-6' : 'w-4')}
          />
        ))}
      </div>
    </div>
  );
}
