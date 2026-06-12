'use client';

import { HeroSkeleton, ProductGridSkeleton } from '@/components/homepage';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading state for shop homepage
 * Next.js App Router shows this while the page is loading
 */
export default function ShopLoading() {
  return (
    <div className="flex flex-col min-h-screen bg-muted/20">
      {/* Hero Section Skeleton */}
      <section className="bg-background">
        <div className="container mx-auto px-4 py-4">
          <HeroSkeleton />
        </div>
      </section>

      {/* Trust Badges Skeleton */}
      <section className="bg-background border-y">
        <div className="container mx-auto px-4 py-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-2 p-2">
                <Skeleton className="h-12 w-12 rounded-full" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-3 w-24 hidden sm:block" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Flash Sale Skeleton */}
      <section className="bg-gradient-to-r from-red-500 to-orange-500">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-4">
            <Skeleton className="h-8 w-40 bg-white/20" />
            <Skeleton className="h-10 w-48 bg-white/20" />
          </div>
          <ProductGridSkeleton />
        </div>
      </section>

      {/* Featured Products Skeleton */}
      <section className="bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <Skeleton className="h-7 w-48 mb-2" />
              <Skeleton className="h-4 w-64" />
            </div>
            <Skeleton className="h-9 w-24" />
          </div>
          <ProductGridSkeleton />
        </div>
      </section>

      {/* More Products Skeleton */}
      <section className="bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <Skeleton className="h-7 w-40 mb-2" />
              <Skeleton className="h-4 w-56" />
            </div>
            <Skeleton className="h-9 w-24" />
          </div>
          <ProductGridSkeleton />
        </div>
      </section>

      {/* Newsletter Skeleton */}
      <section className="bg-primary">
        <div className="container mx-auto px-4 py-16 text-center">
          <Skeleton className="h-9 w-64 mx-auto mb-4 bg-white/20" />
          <Skeleton className="h-5 w-96 mx-auto mb-8 bg-white/20" />
          <div className="max-w-md mx-auto flex gap-2">
            <Skeleton className="h-10 flex-1 bg-white/20" />
            <Skeleton className="h-10 w-24 bg-white/20" />
          </div>
        </div>
      </section>
    </div>
  );
}
