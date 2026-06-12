import { Skeleton } from '@/components/ui/skeleton';

export default function CartLoading() {
  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6">
      <Skeleton className="h-7 w-32 mb-4" />

      <div className="flex flex-col lg:flex-row gap-5">
        {/* Left column - Cart items */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-lg shadow-sm">
            {/* Header row skeleton */}
            <div className="hidden lg:flex items-center gap-4 px-4 py-3 border-b">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-4 w-40" />
            </div>

            {/* Item row skeletons */}
            {[1, 2, 3].map((i) => (
              <div key={i} className="px-4 py-4 border-b last:border-b-0">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-4 w-4 shrink-0" />
                  <Skeleton className="h-20 w-20 rounded-md shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                  <Skeleton className="h-4 w-20 hidden lg:block" />
                  <Skeleton className="h-8 w-24 hidden lg:block" />
                  <Skeleton className="h-4 w-20 hidden lg:block" />
                  <Skeleton className="h-4 w-4 hidden lg:block" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right column - Summary */}
        <div className="w-full lg:w-[320px] shrink-0">
          <div className="bg-white rounded-lg shadow-sm p-4 space-y-4">
            <Skeleton className="h-4 w-48" />
            <div className="space-y-3">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="flex justify-between">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>
            <Skeleton className="h-px w-full" />
            <div className="flex justify-between">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-6 w-24" />
            </div>
            <Skeleton className="h-11 w-full rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
