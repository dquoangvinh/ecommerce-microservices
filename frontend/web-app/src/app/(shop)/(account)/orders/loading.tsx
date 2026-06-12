import { Skeleton } from '@/components/ui/skeleton';

/**
 * Orders Page Loading State — matches Tiki-style layout
 */
export default function OrdersLoading() {
  return (
    <>
      {/* Title */}
      <Skeleton className="h-7 w-48 mb-4" />

      {/* Card */}
      <div className="rounded-lg border bg-card">
        {/* Tab bar */}
        <div className="flex border-b p-1">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-10 flex-1 mx-1 rounded" />
          ))}
        </div>

        {/* Search bar */}
        <div className="p-4 border-b">
          <Skeleton className="h-10 w-full rounded-md" />
        </div>

        {/* Order cards */}
        <div className="divide-y">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-4 space-y-3">
              {/* Status */}
              <Skeleton className="h-4 w-24" />

              {/* Product row */}
              <div className="flex items-start gap-3">
                <Skeleton className="h-20 w-20 rounded shrink-0" />
                <div className="flex-1 flex items-start justify-between gap-2">
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3.5 w-1/3" />
                  </div>
                  <Skeleton className="h-4 w-20 shrink-0" />
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-3 border-t">
                <Skeleton className="h-5 w-36" />
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20 rounded-md" />
                  <Skeleton className="h-8 w-24 rounded-md" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
