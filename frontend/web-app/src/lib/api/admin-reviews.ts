import { config } from '@/config';
import { api } from './client';
import type { ApiResponse, PageResponse, PaginationParams } from '@/types';

const { endpoints } = config;

export interface AdminReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  verifiedPurchase: boolean;
  createdAt: string;
  productName: string;
}

export interface AdminReviewFilters {
  status?: string;
  keyword?: string;
  rating?: number;
}

export interface AdminReviewStats {
  totalReviews: number;
  pendingReviews: number;
  approvedReviews: number;
  rejectedReviews: number;
}

export const adminReviewsApi = {
  getAll: async (
    filters?: AdminReviewFilters,
    pagination?: PaginationParams & { sort?: string },
    token?: string
  ): Promise<ApiResponse<PageResponse<AdminReview>>> => {
    const params = new URLSearchParams();

    if (filters?.status) params.append('status', filters.status);
    if (filters?.keyword) params.append('keyword', filters.keyword);
    if (filters?.rating) params.append('rating', String(filters.rating));
    if (pagination?.page !== undefined) params.append('page', String(pagination.page));
    if (pagination?.size) params.append('size', String(pagination.size));
    if (pagination?.sort) params.append('sort', pagination.sort);

    const query = params.toString();
    const url = `${endpoints.adminReviews}${query ? `?${query}` : ''}`;
    return api.get<ApiResponse<PageResponse<AdminReview>>>(url, { token });
  },

  getStats: async (token?: string): Promise<ApiResponse<AdminReviewStats>> => {
    return api.get<ApiResponse<AdminReviewStats>>(`${endpoints.adminReviews}/stats`, { token });
  },

  approve: async (id: string, token?: string): Promise<ApiResponse<AdminReview>> => {
    return api.patch<ApiResponse<AdminReview>>(`${endpoints.adminReviews}/${id}/approve`, null, { token });
  },

  reject: async (id: string, token?: string): Promise<ApiResponse<AdminReview>> => {
    return api.patch<ApiResponse<AdminReview>>(`${endpoints.adminReviews}/${id}/reject`, null, { token });
  },

  delete: async (id: string, token?: string): Promise<ApiResponse<void>> => {
    return api.delete<ApiResponse<void>>(`${endpoints.adminReviews}/${id}`, { token });
  },
};
