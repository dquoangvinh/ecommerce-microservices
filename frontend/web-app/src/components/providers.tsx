'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider } from 'next-auth/react';
import { useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { SessionErrorWatcher } from '@/components/auth/session-error-watcher';

interface ProvidersProps {
  children: React.ReactNode;
}

// Query cache time constants (in milliseconds)
const CACHE_TIME = {
  products: 5 * 60 * 1000, // 5 minutes - products change less frequently
  categories: 30 * 60 * 1000, // 30 minutes - categories rarely change
  user: 15 * 60 * 1000, // 15 minutes - user data
  cart: 0, // Always fresh - cart is critical
  orders: 2 * 60 * 1000, // 2 minutes - orders update frequently
} as const;

// Default stale time - how long data is considered fresh
const STALE_TIME = {
  default: 60 * 1000, // 1 minute
  products: 2 * 60 * 1000, // 2 minutes
  categories: 10 * 60 * 1000, // 10 minutes
};

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data is considered fresh for 1 minute by default
        staleTime: STALE_TIME.default,
        // Cache is kept for 5 minutes after last subscriber leaves
        gcTime: 5 * 60 * 1000,
        // Don't refetch when window regains focus (reduces unnecessary requests)
        refetchOnWindowFocus: false,
        // Don't refetch when reconnecting
        refetchOnReconnect: false,
        // Retry failed requests up to 2 times
        retry: 2,
        // Exponential backoff for retries
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      },
      mutations: {
        // Retry mutations once on failure
        retry: 1,
      },
    },
  });
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(createQueryClient);

  return (
    // Keycloak access_token TTL is 5 minutes. Re-fetch the session every
    // 4 minutes so NextAuth's jwt callback can refresh the access token
    // via the refresh_token BEFORE the old one expires. Without this,
    // long-lived tabs keep sending a stale Bearer and get 401 from
    // the gateway with "Jwt expired". Also re-fetch on window focus so
    // tabs left in the background recover as soon as the user returns.
    <SessionProvider refetchInterval={4 * 60} refetchOnWindowFocus>
      <QueryClientProvider client={queryClient}>
          <SessionErrorWatcher />
          {children}
          <Toaster position="top-right" offset={64} richColors toastOptions={{ className: 'max-w-[360px]' }} />
      </QueryClientProvider>
    </SessionProvider>
  );
}

// Export cache time constants for use in query hooks
export { CACHE_TIME, STALE_TIME };
