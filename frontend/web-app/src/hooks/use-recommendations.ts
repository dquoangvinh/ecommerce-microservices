'use client';

import { useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { STALE_TIME, CACHE_TIME } from '@/components/providers';
import {
  recommendationsApi,
  userRecommendationsApi,
  cartRecommendationsApi,
} from '@/lib/api/recommendations';
import { productsApi } from '@/lib/api/products';
import type {
  Recommendation,
  SimilarProduct,
  TrendingProduct,
  Product,
  SimilarProductWithDetails,
  TrendingProductWithDetails,
  RecommendationWithProduct,
  TrackEventRequest,
} from '@/types';

// Query keys for cache management
export const recommendationKeys = {
  all: ['recommendations'] as const,
  similar: (productId: string) => [...recommendationKeys.all, 'similar', productId] as const,
  trending: (categoryId?: string) => [...recommendationKeys.all, 'trending', categoryId] as const,
  personalized: () => [...recommendationKeys.all, 'personalized'] as const,
  cart: (productIds: string[]) =>
    [...recommendationKeys.all, 'cart', productIds.sort().join(',')] as const,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Helper to enrich recommendations with product details
async function enrichWithProducts<T extends { productId: string }>(
  items: T[]
): Promise<(T & { product?: Product })[]> {
  if (!items.length) return [];

  try {
    const productIds = items
      .map((item) => item.productId)
      .filter((id) => UUID_RE.test(id));
    if (!productIds.length) return items.map((item) => ({ ...item, product: undefined }));
    const response = await productsApi.getByIds(productIds);
    const productsMap = new Map(response.data?.map((p) => [p.id, p]) || []);

    return items.map((item) => ({
      ...item,
      product: productsMap.get(item.productId),
    }));
  } catch {
    // Return items without product details on error
    return items.map((item) => ({ ...item, product: undefined }));
  }
}

/**
 * Get similar products for a given product
 */
export function useSimilarProducts(productId: string | null | undefined, limit = 8) {
  return useQuery({
    queryKey: recommendationKeys.similar(productId || ''),
    queryFn: async (): Promise<SimilarProductWithDetails[]> => {
      const response = await recommendationsApi.getSimilarProducts(productId!, limit);
      if (!response.data) return [];
      return enrichWithProducts(response.data);
    },
    enabled: !!productId,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Get trending products from ML service
 */
export function useTrendingProducts(limit = 12, categoryId?: string) {
  return useQuery({
    queryKey: recommendationKeys.trending(categoryId),
    queryFn: async (): Promise<TrendingProductWithDetails[]> => {
      const response = await recommendationsApi.getTrendingProducts(limit, categoryId);
      if (!response.data) return [];
      return enrichWithProducts(response.data);
    },
    enabled: limit > 0,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Get personalized recommendations for authenticated user from ML service
 */
export function usePersonalizedRecommendations(limit = 12) {
  const { data: session } = useSession();
  const token = session?.accessToken;

  return useQuery({
    queryKey: recommendationKeys.personalized(),
    queryFn: async (): Promise<RecommendationWithProduct[]> => {
      const response = await userRecommendationsApi.getPersonalized(token, limit);
      if (!response.data) return [];
      return enrichWithProducts(response.data);
    },
    // limit === 0 is the "disabled" sentinel passed by callers (e.g.
    // TrendingProducts when not personalizing). The ML endpoint requires
    // limit >= 1, so skip the request entirely — mirrors useTrendingProducts.
    enabled: !!token && limit > 0,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Get cart-based recommendations
 */
export function useCartRecommendations(productIds: string[], limit = 8) {
  return useQuery({
    queryKey: recommendationKeys.cart(productIds),
    queryFn: async (): Promise<RecommendationWithProduct[]> => {
      const response = await cartRecommendationsApi.getForCart(productIds, limit);
      if (!response.data) return [];
      return enrichWithProducts(response.data);
    },
    enabled: productIds.length > 0,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Track user behavior event
 */
export function useTrackEvent() {
  const { data: session } = useSession();
  // Use ref so mutationFn always reads the latest token,
  // even when called from a stale useEffect closure.
  const tokenRef = useRef(session?.accessToken);
  tokenRef.current = session?.accessToken;

  return useMutation({
    mutationFn: async (request: TrackEventRequest) => {
      // Only store VIEW events locally for "recently viewed" display
      if (request.eventType === 'VIEW') {
        storeLocalViewEvent(request.productId);
      }

      // Track ALL event types server-side for ML recommendations.
      // Fire-and-forget: `trackEvent` always resolves (never throws) because
      // analytics failure must never disrupt UX — see lib/api/recommendations.ts.
      const token = tokenRef.current;
      if (token) {
        await userRecommendationsApi.trackEvent(token, request);
      }
    },
    retry: 0,
    meta: { silent: true },
  });
}

// Local storage for recently viewed (for non-authenticated users)
const RECENTLY_VIEWED_KEY = 'recently-viewed-products';
const MAX_RECENTLY_VIEWED = 20;

function storeLocalViewEvent(productId: string) {
  if (typeof window === 'undefined') return;

  try {
    const stored = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const items: { productId: string; viewedAt: string }[] = stored ? JSON.parse(stored) : [];

    // Remove if already exists
    const filtered = items.filter((item) => item.productId !== productId);

    // Add to front
    filtered.unshift({
      productId,
      viewedAt: new Date().toISOString(),
    });

    // Keep only latest
    const limited = filtered.slice(0, MAX_RECENTLY_VIEWED);

    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(limited));
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Get recently viewed from localStorage (for non-authenticated users or as fallback)
 */
export function useLocalRecentlyViewed(limit = 12) {
  return useQuery({
    queryKey: ['local-recently-viewed'],
    queryFn: async (): Promise<{ productId: string; viewedAt: string; product?: Product }[]> => {
      if (typeof window === 'undefined') return [];

      try {
        const stored = localStorage.getItem(RECENTLY_VIEWED_KEY);
        if (!stored) return [];

        const items: { productId: string; viewedAt: string }[] = JSON.parse(stored);
        const limited = items.slice(0, limit);

        return enrichWithProducts(limited);
      } catch {
        return [];
      }
    },
    staleTime: 0,
    gcTime: 0,
  });
}

/**
 * Invalidate recommendation caches
 */
export function useInvalidateRecommendations() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () =>
      queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
    invalidateSimilar: (productId: string) =>
      queryClient.invalidateQueries({ queryKey: recommendationKeys.similar(productId) }),
    invalidatePersonalized: () =>
      queryClient.invalidateQueries({ queryKey: recommendationKeys.personalized() }),
    invalidateTrending: () =>
      queryClient.invalidateQueries({ queryKey: recommendationKeys.trending() }),
  };
}
