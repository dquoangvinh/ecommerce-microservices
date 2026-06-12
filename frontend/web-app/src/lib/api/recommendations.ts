import { api } from './client';
import type {
  ApiResponse,
  Recommendation,
  SimilarProduct,
  TrendingProduct,
  TrackEventRequest,
} from '@/types';

// Use relative URLs to go through Next.js rewrite → API Gateway
// This avoids CORS issues when calling from browser

/**
 * Public API - No authentication required
 */
export const recommendationsApi = {
  /**
   * Get similar products based on content similarity (pgvector)
   */
  getSimilarProducts: async (
    productId: string,
    limit = 8
  ): Promise<ApiResponse<SimilarProduct[]>> => {
    return api.get<ApiResponse<SimilarProduct[]>>(
      `/api/v1/recommendations/products/${productId}/similar?limit=${limit}`
    );
  },

  /**
   * Get trending products (based on recent activity)
   */
  getTrendingProducts: async (
    limit = 12,
    categoryId?: string
  ): Promise<ApiResponse<TrendingProduct[]>> => {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (categoryId) params.append('categoryId', categoryId);
    return api.get<ApiResponse<TrendingProduct[]>>(
      `/api/v1/recommendations/trending?${params}`
    );
  },

};

/**
 * Authenticated API - Requires user authentication
 */
export const userRecommendationsApi = {
  /**
   * Get personalized recommendations for the current user
   */
  getPersonalized: async (
    token: string,
    limit = 12
  ): Promise<ApiResponse<Recommendation[]>> => {
    return api.get<ApiResponse<Recommendation[]>>(
      `/api/v1/recommendations/users/me/personalized?limit=${limit}`,
      { token }
    );
  },

  /**
   * Track user behavior event (view, add to cart, purchase).
   *
   * Fire-and-forget, best-effort delivery — industry standard for analytics
   * (Google Analytics, Segment, Mixpanel, Meta Pixel all silent-fail on error).
   * Uses `navigator.sendBeacon()` when available so events still ship after
   * the tab closes; falls back to fetch with `keepalive: true`. Errors are
   * swallowed — ML models are robust to event loss < 10%.
   */
  trackEvent: async (
    token: string,
    request: TrackEventRequest
  ): Promise<void> => {
    const url = `/api/v1/recommendations/track`;
    const payload = JSON.stringify(request);

    // Prefer sendBeacon: fires even during page unload, non-blocking.
    // Limitation: cannot set Authorization header, so include token in body
    // (or rely on session cookie forwarded by proxy.ts).
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        const sent = navigator.sendBeacon(url, blob);
        if (sent) return;
      } catch {
        // fall through to fetch
      }
    }

    // Fallback: fetch with keepalive so it survives tab close.
    try {
      await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: payload,
        keepalive: true,
      });
    } catch {
      // Silent — analytics failure must never disrupt UX.
    }
  },
};

/**
 * Cart-specific recommendations
 */
export const cartRecommendationsApi = {
  /**
   * Get recommendations based on cart items
   */
  getForCart: async (
    productIds: string[],
    limit = 8
  ): Promise<ApiResponse<Recommendation[]>> => {
    const params = new URLSearchParams({ limit: limit.toString() });
    productIds.forEach((id) => params.append('productIds', id));
    return api.get<ApiResponse<Recommendation[]>>(
      `/api/v1/recommendations/cart?${params}`
    );
  },

};
