import { api } from './client';
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
  Review,
  ReviewStats,
  CreateReviewRequest,
} from '@/types';

const endpoints = {
  productReviews: (productId: string) =>
    `/api/v1/products/${productId}/reviews`,
  reviewStats: (productId: string) =>
    `/api/v1/reviews/stats/products/${productId}`,
};

function buildPaginationQuery(pagination?: PaginationParams): string {
  if (!pagination) return '';
  const params = new URLSearchParams();
  if (pagination.page !== undefined) params.set('page', String(pagination.page));
  if (pagination.size !== undefined) params.set('size', String(pagination.size));
  return params.toString();
}

export const reviewsApi = {
  /**
   * Get reviews for a product
   */
  getByProduct: (
    productId: string,
    pagination?: PaginationParams
  ): Promise<ApiResponse<PageResponse<Review>>> => {
    const query = buildPaginationQuery(pagination);
    const url = query
      ? `${endpoints.productReviews(productId)}?${query}`
      : endpoints.productReviews(productId);
    return api.get<ApiResponse<PageResponse<Review>>>(url);
  },

  /**
   * Get detailed review statistics for a product
   */
  getStats: (productId: string): Promise<ApiResponse<ReviewStats>> =>
    api.get<ApiResponse<ReviewStats>>(endpoints.reviewStats(productId)),

  /**
   * Create a review for a product
   */
  create: (
    productId: string,
    data: CreateReviewRequest,
    token?: string
  ): Promise<ApiResponse<Review>> =>
    api.post<ApiResponse<Review>>(endpoints.productReviews(productId), data, {
      token,
    }),

};
