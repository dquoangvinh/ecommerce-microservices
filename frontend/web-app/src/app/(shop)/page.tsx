import {
  QueryClient,
  dehydrate,
  HydrationBoundary,
} from '@tanstack/react-query';
import { Homepage, HomepageErrorBoundary } from '@/components/homepage';
import { fetchCategoryTree } from '@/lib/api/categories';

/**
 * Homepage - Main shop landing page (Server Component)
 *
 * Prefetches categories on the server so the sidebar renders
 * instantly without a loading flash. Client-side useCategories()
 * picks up the dehydrated data via HydrationBoundary.
 *
 * @see https://tanstack.com/query/v5/docs/react/guides/advanced-ssr
 */
export default async function HomePage() {
  const queryClient = new QueryClient();

  // Prefetch categories on server — data is dehydrated into HTML
  await queryClient.prefetchQuery({
    queryKey: ['categories', 'tree'],
    queryFn: fetchCategoryTree,
    staleTime: 10 * 60 * 1000, // 10 min
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <HomepageErrorBoundary>
        <Homepage />
      </HomepageErrorBoundary>
    </HydrationBoundary>
  );
}
