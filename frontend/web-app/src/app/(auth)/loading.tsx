import { Skeleton } from '@/components/ui/skeleton';

/**
 * Auth Pages Loading State
 */
export default function AuthLoading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo/Title */}
        <div className="text-center space-y-2">
          <Skeleton className="h-10 w-32 mx-auto" />
          <Skeleton className="h-5 w-48 mx-auto" />
        </div>

        {/* Form Card */}
        <div className="border rounded-lg p-6 space-y-4">
          {/* Form Fields */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>

          {/* Submit Button */}
          <Skeleton className="h-10 w-full" />

          {/* Links */}
          <div className="flex justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>

        {/* OAuth Buttons */}
        <div className="space-y-3">
          <div className="relative">
            <Skeleton className="h-px w-full" />
            <Skeleton className="h-4 w-16 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background" />
          </div>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
