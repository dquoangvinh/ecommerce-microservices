import { api } from './client';
import type {
  ApiResponse,
  PageResponse,
  PaginationParams,
  AdminUser,
  UserAddress,
  AdminUserFilters,
  UpdateUserRequest,
} from '@/types';

// Use relative URLs to go through Next.js rewrite → API Gateway
// This avoids CORS issues when calling from browser
const endpoints = {
  // Admin user endpoints
  adminUsers: '/api/v1/admin/users',

  // User controller endpoints
  user: (userId: string) => `/api/v1/users/${userId}`,
  userAddresses: (userId: string) => `/api/v1/admin/users/${userId}/addresses`,
};

/**
 * Build query params for admin user filters
 */
function buildFilterQuery(
  filters?: AdminUserFilters,
  pagination?: PaginationParams
): string {
  const params = new URLSearchParams();

  if (filters?.keyword) params.set('keyword', filters.keyword);
  if (filters?.status) params.set('status', filters.status);
  if (filters?.emailVerified !== undefined)
    params.set('emailVerified', String(filters.emailVerified));
  if (filters?.startDate) params.set('startDate', filters.startDate);
  if (filters?.endDate) params.set('endDate', filters.endDate);

  if (pagination?.page !== undefined) params.set('page', String(pagination.page));
  if (pagination?.size !== undefined) params.set('size', String(pagination.size));

  return params.toString();
}

export const adminUsersApi = {
  // ==================== Admin User Endpoints ====================

  /**
   * Get users with filters
   */
  getUsers: (
    filters?: AdminUserFilters,
    pagination?: PaginationParams,
    token?: string
  ): Promise<ApiResponse<PageResponse<AdminUser>>> => {
    const query = buildFilterQuery(filters, pagination);
    const url = query
      ? `${endpoints.adminUsers}?${query}`
      : endpoints.adminUsers;
    return api.get<ApiResponse<PageResponse<AdminUser>>>(url, { token });
  },

  /**
   * Get a single user by ID
   */
  getById: (userId: string, token?: string): Promise<ApiResponse<AdminUser>> =>
    api.get<ApiResponse<AdminUser>>(endpoints.user(userId), { token }),

  // ==================== User Profile Update ====================

  /**
   * Update user profile (admin)
   */
  updateUser: (
    userId: string,
    data: UpdateUserRequest,
    token?: string
  ): Promise<ApiResponse<AdminUser>> =>
    api.put<ApiResponse<AdminUser>>(endpoints.user(userId), data, { token }),

  /**
   * Toggle user status (suspend/activate)
   */
  toggleStatus: (
    userId: string,
    status: 'ACTIVE' | 'SUSPENDED',
    token?: string
  ): Promise<ApiResponse<AdminUser>> =>
    api.patch<ApiResponse<AdminUser>>(`${endpoints.user(userId)}/status`, { status }, { token }),

  // ==================== User Addresses ====================

  /**
   * Get user addresses (admin view)
   */
  getAddresses: (
    userId: string,
    token?: string
  ): Promise<ApiResponse<UserAddress[]>> =>
    api.get<ApiResponse<UserAddress[]>>(endpoints.userAddresses(userId), { token }),

};
