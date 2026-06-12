import { Skeleton } from '@/components/ui/skeleton';

/**
 * Profile Page Loading State — matches Tiki-style layout
 */
export default function ProfileLoading() {
  return (
    <>
      {/* Title */}
      <Skeleton className="h-7 w-48 mb-4" />

      {/* Card */}
      <div className="rounded-lg border bg-card p-6">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-0">
          {/* LEFT: Personal info form */}
          <div className="flex-1 lg:pr-8 space-y-5">
            <Skeleton className="h-5 w-32 mb-4" />

            {/* Avatar + name fields */}
            <div className="flex items-start gap-4">
              <Skeleton className="h-14 w-14 rounded-full shrink-0" />
              <div className="flex-1 space-y-4">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              </div>
            </div>

            {/* Birthday field */}
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-16" />
              <div className="flex gap-2">
                <Skeleton className="h-10 w-24 rounded-md" />
                <Skeleton className="h-10 w-24 rounded-md" />
                <Skeleton className="h-10 w-28 rounded-md" />
              </div>
            </div>

            {/* Gender field */}
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-16" />
              <div className="flex gap-6">
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-5 w-10" />
                <Skeleton className="h-5 w-12" />
              </div>
            </div>

            {/* Save button */}
            <Skeleton className="h-10 w-32 rounded-md" />
          </div>

          {/* Separator */}
          <div className="hidden lg:block w-px bg-border mx-0" />
          <div className="lg:hidden h-px bg-border" />

          {/* RIGHT: Phone/Email + Security + Social */}
          <div className="flex-1 lg:pl-8 space-y-6">
            <div className="space-y-3">
              <Skeleton className="h-5 w-40" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3.5 w-28" />
                  </div>
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3.5 w-36" />
                  </div>
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>

            <div className="space-y-3">
              <Skeleton className="h-5 w-20" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <Skeleton className="h-4 w-36" />
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>

            <div className="space-y-3">
              <Skeleton className="h-5 w-36" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
