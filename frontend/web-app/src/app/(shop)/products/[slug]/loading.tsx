import { Skeleton } from '@/components/ui/skeleton';

export default function ProductLoading() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6">
      <Skeleton className="h-5 w-32 mb-4" />

      <div className="flex flex-col xl:flex-row gap-4">
        {/* Left content area */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Col1 + Col2 row */}
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Column 1: Image skeleton */}
            <div className="w-full lg:w-[400px] shrink-0">
              <div className="bg-white rounded-lg p-4 space-y-3">
                <Skeleton className="aspect-square w-full rounded-lg" />
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="aspect-square flex-1 rounded-md" />
                  ))}
                </div>
              </div>
            </div>

            {/* Column 2: Info skeleton */}
            <div className="flex-1 min-w-0 space-y-4">
              <div className="bg-white rounded-lg p-4 space-y-4">
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-28 rounded-full" />
                  <Skeleton className="h-6 w-36 rounded-full" />
                </div>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-10 w-40" />
                <Skeleton className="h-20 w-full" />
                <hr className="border-border" />
                <Skeleton className="h-16 w-full" />
                <hr className="border-border" />
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="h-20 rounded-lg" />
                  <Skeleton className="h-20 rounded-lg" />
                  <Skeleton className="h-20 rounded-lg" />
                </div>
              </div>

              {/* Similar Products skeleton */}
              <div className="bg-white rounded-lg p-4 space-y-4">
                <Skeleton className="h-6 w-40" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="aspect-square w-full rounded-lg" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-2/3" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Description skeleton */}
              <div className="bg-white rounded-lg p-4 space-y-3">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-9 w-full rounded-md" />
              </div>
            </div>
          </div>

          {/* Reviews skeleton - spans Col1+Col2 */}
          <div className="bg-white rounded-lg p-6 space-y-4">
            <Skeleton className="h-6 w-48" />
            <div className="flex gap-8">
              <div className="space-y-2">
                <Skeleton className="h-10 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="flex-1 space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-3 w-full" />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Column 3: Purchase sidebar skeleton */}
        <div className="w-full xl:w-[360px] shrink-0">
          <div className="bg-white rounded-lg p-4 space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
            <hr className="border-border" />
            <Skeleton className="h-10 w-32" />
            <hr className="border-border" />
            <div className="flex justify-between items-center">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-6 w-28" />
            </div>
            <Skeleton className="h-12 w-full rounded-md" />
            <Skeleton className="h-12 w-full rounded-md" />
            <div className="flex gap-2">
              <Skeleton className="h-9 flex-1 rounded-md" />
              <Skeleton className="h-9 flex-1 rounded-md" />
            </div>
          </div>
        </div>
      </div>

      {/* Recently Viewed skeleton - horizontal carousel */}
      <div className="mt-6 bg-white rounded-lg p-4">
        <Skeleton className="h-6 w-48 mb-4" />
        <div className="flex gap-2 overflow-hidden">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="w-[163px] shrink-0 space-y-2">
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
