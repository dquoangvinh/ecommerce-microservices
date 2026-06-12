import { config } from '@/config';
import { api, ApiError } from './client';
import type { Order, Address, ApiResponse, PageResponse, PaginationParams, OrderStatus } from '@/types';

const { endpoints } = config;

export interface OrderItemRequest {
  productId: string;
  quantity: number;
}

export interface CreateOrderRequest {
  userEmail: string;
  items: OrderItemRequest[];
  shippingAddress: Omit<Address, 'id' | 'isDefault'>;
  billingAddress?: Omit<Address, 'id' | 'isDefault'>;
  paymentMethod: string;
  notes?: string;
  /** Selected shipping method ID */
  shippingMethodId?: string;
  /** Calculated shipping cost */
  shippingCost?: number;
}

export const ordersApi = {
  getAll: async (
    pagination?: PaginationParams,
    token?: string
  ): Promise<ApiResponse<PageResponse<Order>>> => {
    const params = new URLSearchParams();
    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));

    const queryString = params.toString();
    const url = queryString ? `${endpoints.orders}?${queryString}` : endpoints.orders;

    return api.get(url, { token });
  },

  getById: async (id: string, token: string): Promise<ApiResponse<Order>> => {
    return api.get(`${endpoints.orders}/${id}`, { token });
  },

  getByOrderNumber: async (orderNumber: string, token: string): Promise<ApiResponse<Order>> => {
    return api.get(`${endpoints.orders}/number/${orderNumber}`, { token });
  },

  create: async (data: CreateOrderRequest, token: string): Promise<ApiResponse<Order>> => {
    return api.post(endpoints.orders, data, { token });
  },

  cancel: async (id: string, reason: string, token: string): Promise<ApiResponse<Order>> => {
    return api.post(`${endpoints.orders}/${id}/cancel`, { reason }, { token });
  },
};

// Admin Orders API
export type { OrderStatus } from '@/types';

export interface AdminOrderFilters {
  status?: OrderStatus;
  userId?: string;
  startDate?: string;
  endDate?: string;
  minAmount?: number;
  maxAmount?: number;
  orderNumber?: string;
}

export const adminOrdersApi = {
  getAll: async (
    filters?: AdminOrderFilters,
    pagination?: PaginationParams & { sort?: string },
    token?: string
  ): Promise<ApiResponse<PageResponse<Order>>> => {
    const params = new URLSearchParams();

    if (filters?.status) params.set('status', filters.status);
    if (filters?.userId) params.set('userId', filters.userId);
    if (filters?.startDate) params.set('startDate', filters.startDate);
    if (filters?.endDate) params.set('endDate', filters.endDate);
    if (filters?.minAmount) params.set('minAmount', String(filters.minAmount));
    if (filters?.maxAmount) params.set('maxAmount', String(filters.maxAmount));
    if (filters?.orderNumber) params.set('orderNumber', filters.orderNumber);

    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));
    if (pagination?.sort) params.set('sort', pagination.sort);

    const queryString = params.toString();
    const url = queryString ? `${endpoints.adminOrders}?${queryString}` : `${endpoints.adminOrders}`;

    return api.get(url, { token });
  },

  getById: async (id: string, token: string): Promise<ApiResponse<Order>> => {
    return api.get(`${endpoints.adminOrders}/${id}`, { token });
  },

  /**
   * Fetch an order by its human-readable order number (exact match).
   * The admin detail route is reached via ORD-xxxx (kebab/row/preview links);
   * the backend /{orderId} route only binds a UUID, so order numbers must use
   * this dedicated endpoint instead.
   */
  getByOrderNumber: async (orderNumber: string, token: string): Promise<ApiResponse<Order>> => {
    return api.get(`${endpoints.adminOrders}/number/${encodeURIComponent(orderNumber)}`, { token });
  },

  /**
   * Get orders for a specific user (admin view).
   * Uses the backend userId filter (AdminOrderController accepts @RequestParam UUID userId).
   */
  getByUserId: async (
    userId: string,
    pagination?: PaginationParams & { sort?: string },
    token?: string
  ): Promise<ApiResponse<PageResponse<Order>>> => {
    const params = new URLSearchParams();
    params.set('userId', userId);
    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));
    params.set('sort', pagination?.sort ?? 'createdAt,desc');
    return api.get(`${endpoints.adminOrders}?${params.toString()}`, { token });
  },

  updateStatus: async (
    id: string,
    status: OrderStatus,
    note?: string,
    token?: string
  ): Promise<ApiResponse<Order>> => {
    return api.patch(`${endpoints.adminOrders}/${id}/status`, { status, note }, { token });
  },

  /**
   * Admin-cancel an order (saga compensation, no ownership check).
   * Backend: POST /api/v1/admin/orders/{id}/cancel with `reason` as a
   * @RequestParam (NOT a JSON body). This is the correct cancel path —
   * sending status=CANCELLED to updateStatus is always rejected (400).
   */
  cancel: async (
    id: string,
    reason: string,
    token?: string
  ): Promise<ApiResponse<Order>> => {
    return api.post(
      `${endpoints.adminOrders}/${id}/cancel?reason=${encodeURIComponent(reason)}`,
      undefined,
      { token }
    );
  },

  getStats: async (
    range: string = '30d',
    token?: string
  ): Promise<ApiResponse<OrderStatsDto>> => {
    return api.get(`${endpoints.adminOrders}/stats?range=${range}`, { token });
  },

};

/**
 * Extract the human-readable backend error message from a thrown ApiError.
 * The backend envelope is { success:false, message, error:{ code, description } };
 * prefer the specific description (e.g. "Cannot transition from PROCESSING to
 * DELIVERED") over a generic fallback. Never swallow the real reason.
 */
export function getOrderApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const data = error.data as
      | { message?: string; error?: { description?: string } }
      | null
      | undefined;
    const detail = data?.error?.description || data?.message;
    if (detail && detail.trim()) return detail;
  }
  return fallback;
}

export interface OrderStatsDto {
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  shippedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  todayOrders: number;
  weekOrders: number;
  monthOrders: number;
  ordersByStatus: Record<string, number>;
  averageOrderValue: number;
  revenueChange: number | null;
  ordersChange: number | null;
  aovChange: number | null;
}
