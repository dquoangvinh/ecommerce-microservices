import { api } from './client';
import type { ApiResponse, Product, PageResponse } from '@/types';

/**
 * Search bar API — autocomplete suggestions, trending queries, and query tracking.
 *
 * <p>Autocomplete currently uses the public product-service catalog endpoint
 * (which returns full Product DTOs with slug + images). The dedicated
 * search-service /api/v1/search/products/autocomplete endpoint exists and is
 * ready for future use once a full Elasticsearch reindex job is in place.</p>
 *
 * <p>Trending and tracking go directly to search-service, which uses Redis
 * sorted sets ({@code search:trending:queries}) with a 7-day TTL.</p>
 */
export const searchBarApi = {
  /**
   * Get product suggestions for the autocomplete dropdown.
   * Returns up to {@code limit} active products whose name or description
   * matches the query.
   */
  getProductSuggestions: async (
    query: string,
    limit = 8,
  ): Promise<ApiResponse<PageResponse<Product>>> => {
    const params = new URLSearchParams({
      search: query,
      size: String(limit),
      status: 'ACTIVE',
    });
    return api.get(`/api/v1/products?${params.toString()}`);
  },

  /**
   * Get top trending search queries from the last 7 days.
   * Backed by a Redis sorted set populated by {@link trackQuery}.
   */
  getTrendingQueries: async (limit = 5): Promise<ApiResponse<string[]>> => {
    return api.get(`/api/v1/search/trending?limit=${limit}`);
  },

  /**
   * Track a search query as trending. Fire-and-forget — failures are logged
   * but never thrown to the caller, so the search bar UX is never broken by
   * a Redis hiccup.
   */
  trackQuery: async (query: string): Promise<void> => {
    const trimmed = query.trim();
    if (!trimmed) return;
    try {
      await api.post(
        `/api/v1/search/track?q=${encodeURIComponent(trimmed)}`,
        undefined,
      );
    } catch {
      // Non-critical — never break the search request
    }
  },
};
