'use client';

import { useMutation, useQuery, keepPreviousData } from '@tanstack/react-query';
import { searchBarApi } from '@/lib/api/search';
import type { Product } from '@/types';

const SUGGEST_STALE_MS = 30_000; // 30s — autocomplete results change rarely
const TRENDING_STALE_MS = 5 * 60_000; // 5min — trending list updates slowly

/**
 * TanStack Query hook for autocomplete product suggestions.
 *
 * <p>Uses {@code keepPreviousData} so the dropdown doesn't flicker while the
 * user is typing — the previous results stay visible until the new ones land.
 * Min query length is 2 chars (matches the backend edge_ngram min_gram=2).</p>
 */
export function useProductSuggestions(query: string, limit = 8) {
  return useQuery({
    queryKey: ['search-bar', 'suggest', query, limit],
    queryFn: async (): Promise<Product[]> => {
      const response = await searchBarApi.getProductSuggestions(query, limit);
      return response.data?.content ?? [];
    },
    enabled: query.trim().length >= 2,
    staleTime: SUGGEST_STALE_MS,
    placeholderData: keepPreviousData,
  });
}

/**
 * Top trending search queries (Redis sorted set, last 7 days).
 */
export function useTrendingSearches(limit = 5) {
  return useQuery({
    queryKey: ['search-bar', 'trending', limit],
    queryFn: async (): Promise<string[]> => {
      const response = await searchBarApi.getTrendingQueries(limit);
      return response.data ?? [];
    },
    staleTime: TRENDING_STALE_MS,
  });
}

/**
 * Mutation hook to track a query as trending.
 * Fire-and-forget — failures are silently swallowed by the API client.
 */
export function useTrackSearch() {
  return useMutation({
    mutationFn: (query: string) => searchBarApi.trackQuery(query),
  });
}
