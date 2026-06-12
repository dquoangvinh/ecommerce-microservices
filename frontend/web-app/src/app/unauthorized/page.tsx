'use client';

import { useRouter } from 'next/navigation';
import { federatedLogout } from '@/lib/auth-actions';
import { ShieldX, ArrowLeft, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Unauthorized Access Page
 *
 * Shown when a user tries to access a resource they don't have permission for.
 * Typically when authenticated but lacking required roles.
 */
export default function UnauthorizedPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "w-full max-w-md")}>
        <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "text-center")}>
          <div className="flex justify-center mb-4">
            <div className="h-16 w-16 bg-destructive/10 rounded-full flex items-center justify-center">
              <ShieldX className="h-8 w-8 text-destructive" />
            </div>
          </div>
          <div className={cn("leading-none font-semibold", "text-2xl")}>Access Denied</div>
          <div className="text-muted-foreground text-sm">
            You don&apos;t have permission to access this resource.
          </div>
        </div>
        <div className="px-6 text-center text-sm text-muted-foreground">
          <p>
            This area is restricted to authorized staff members only.
            If you believe this is an error, please contact your administrator.
          </p>
        </div>
        <div className={cn("flex items-center px-6", "flex flex-col gap-3")}>
          <Button
            onClick={() => router.push('/')}
            className="w-full"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Go to Homepage
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              const logoutUrl = await federatedLogout('/login');
              window.location.href = logoutUrl;
            }}
            className="w-full"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sign out and try different account
          </Button>
        </div>
      </div>
    </div>
  );
}
