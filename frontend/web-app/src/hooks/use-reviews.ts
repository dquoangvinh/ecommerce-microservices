'use client';

import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { reviewsApi } from '@/lib/api/reviews';
import { STALE_TIME, CACHE_TIME } from '@/components/providers';
import type {
  CreateReviewRequest,
} from '@/types';

// Query keys for cache management
export const reviewKeys = {
  all: ['reviews'] as const,
  lists: () => [...reviewKeys.all, 'list'] as const,
  byProduct: (productId: string) => [...reviewKeys.all, 'product', productId] as const,
  stats: (productId: string) => [...reviewKeys.all, 'stats', productId] as const,
};

// ==================== Public Query Hooks ====================

/**
 * Fetch reviews for a product with pagination
 */
export function useProductReviews(
  productId: string | null | undefined,
  options?: { page?: number; size?: number }
) {
  return useQuery({
    queryKey: [...reviewKeys.byProduct(productId || ''), options],
    queryFn: async () => {
      const response = await reviewsApi.getByProduct(productId!, {
        page: options?.page ?? 0,
        size: options?.size ?? 10,
      });
      return response.data ?? { content: [], totalElements: 0, totalPages: 0, first: true, last: true, page: 0, size: 10 };
    },
    enabled: !!productId,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch reviews for a product with infinite scroll
 */
export function useInfiniteProductReviews(
  productId: string | null | undefined,
  options?: { size?: number }
) {
  return useInfiniteQuery({
    queryKey: [...reviewKeys.byProduct(productId || ''), 'infinite', options],
    queryFn: async ({ pageParam = 0 }) => {
      const response = await reviewsApi.getByProduct(productId!, {
        page: pageParam,
        size: options?.size ?? 10,
      });
      return response.data ?? { content: [], totalElements: 0, totalPages: 0, first: true, last: true, page: 0, size: 10 };
    },
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : (lastPage.page ?? 0) + 1,
    initialPageParam: 0,
    enabled: !!productId,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch detailed review statistics for a product
 */
export function useReviewStats(productId: string | null | undefined) {
  return useQuery({
    queryKey: reviewKeys.stats(productId || ''),
    queryFn: async () => {
      const response = await reviewsApi.getStats(productId!);
      return response.data ?? null;
    },
    enabled: !!productId,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

// ==================== Mutation Hooks ====================

/**
 * Create a review for a product
 */
export function useCreateReview(productId: string) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: async (data: CreateReviewRequest) => {
      const response = await reviewsApi.create(
        productId,
        data,
        session?.accessToken
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.byProduct(productId) });
      queryClient.invalidateQueries({ queryKey: reviewKeys.stats(productId) });
    },
  });
}

// ==================== Utility Hooks ====================

/**
 * Invalidate review caches
 */
export function useInvalidateReviews() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () =>
      queryClient.invalidateQueries({ queryKey: reviewKeys.all }),
    invalidateProduct: (productId: string) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.byProduct(productId) });
      queryClient.invalidateQueries({ queryKey: reviewKeys.stats(productId) });
    },
  };
}
