import { config } from '@/config';
import { api } from './client';
import type {
  ApiResponse,
  PageResponse,
  InventoryItem,
  InventoryStats,
  StockAvailability,
  StockMovement,
  AdjustStockRequest,
  CreateInventoryRequest,
  InventoryStatus,
} from '@/types';

const { endpoints } = config;

// ============================================
// Inventory API
// ============================================

export const inventoryApi = {
  // Create inventory item
  create: async (
    data: CreateInventoryRequest,
    token?: string
  ): Promise<InventoryItem> => {
    const response = await api.post<ApiResponse<InventoryItem>>(
      endpoints.inventory,
      data,
      { token }
    );
    return response.data;
  },

  // Get inventory by ID
  getById: async (id: string, token?: string): Promise<InventoryItem> => {
    const response = await api.get<ApiResponse<InventoryItem>>(
      `${endpoints.inventory}/${id}`,
      { token }
    );
    return response.data;
  },

  // Get inventory by product ID
  getByProductId: async (
    productId: string,
    token?: string
  ): Promise<InventoryItem[]> => {
    const response = await api.get<ApiResponse<InventoryItem[]>>(
      `${endpoints.inventory}/product/${productId}`,
      { token }
    );
    return response.data;
  },

  // Check stock availability for a product
  checkAvailability: async (
    productId: string,
    token?: string
  ): Promise<StockAvailability> => {
    const response = await api.get<ApiResponse<StockAvailability>>(
      `${endpoints.inventory}/product/${productId}/availability`,
      { token }
    );
    return response.data;
  },

  // Batch check stock availability for multiple products
  batchCheckAvailability: async (
    productIds: string[],
    token?: string
  ): Promise<Record<string, StockAvailability>> => {
    const response = await api.post<ApiResponse<{ availabilities: Record<string, StockAvailability> }>>(
      `${endpoints.inventory}/batch-availability`,
      { productIds },
      { token }
    );
    return response.data.availabilities;
  },

  // Adjust stock
  adjustStock: async (
    data: AdjustStockRequest,
    token?: string
  ): Promise<InventoryItem> => {
    const response = await api.post<ApiResponse<InventoryItem>>(
      `${endpoints.inventory}/adjust`,
      data,
      { token }
    );
    return response.data;
  },

  // Search inventory with pagination
  search: async (
    params: {
      search?: string;
      status?: InventoryStatus;
      page?: number;
      size?: number;
      sortBy?: string;
      sortDir?: string;
    },
    token?: string
  ): Promise<PageResponse<InventoryItem>> => {
    const searchParams = new URLSearchParams();
    if (params.search) searchParams.append('search', params.search);
    if (params.status) searchParams.append('status', params.status);
    searchParams.append('page', String(params.page ?? 0));
    searchParams.append('size', String(params.size ?? 10));
    if (params.sortBy) searchParams.append('sortBy', params.sortBy);
    if (params.sortDir) searchParams.append('sortDir', params.sortDir);

    const response = await api.get<ApiResponse<PageResponse<InventoryItem>>>(
      `${endpoints.inventory}/search?${searchParams.toString()}`,
      { token }
    );
    return response.data;
  },

  // Get inventory stats
  getStats: async (token?: string): Promise<InventoryStats> => {
    const response = await api.get<ApiResponse<InventoryStats>>(
      `${endpoints.inventory}/stats`,
      { token }
    );
    return response.data;
  },

  // Reserve stock
  reserveStock: async (
    data: { productId: string; warehouseId: string; quantity: number; orderId: string },
    token?: string
  ): Promise<unknown> => {
    const response = await api.post<ApiResponse<unknown>>(
      `${endpoints.inventory}/reserve`,
      data,
      { token }
    );
    return response.data;
  },

  // Confirm reservation
  confirmReservation: async (orderId: string, token?: string): Promise<void> => {
    await api.post<ApiResponse<void>>(
      `${endpoints.inventory}/reserve/${orderId}/confirm`,
      undefined,
      { token }
    );
  },

  // Release reservation
  releaseReservation: async (
    orderId: string,
    reason?: string,
    token?: string
  ): Promise<void> => {
    const params = new URLSearchParams();
    if (reason) params.append('reason', reason);

    await api.post<ApiResponse<void>>(
      `${endpoints.inventory}/reserve/${orderId}/release?${params.toString()}`,
      undefined,
      { token }
    );
  },

  // Get stock movement history for an inventory item (paginated, newest first)
  getMovements: async (
    inventoryItemId: string,
    params: { page?: number; size?: number } = {},
    token?: string
  ): Promise<PageResponse<StockMovement>> => {
    const searchParams = new URLSearchParams();
    searchParams.append('page', String(params.page ?? 0));
    searchParams.append('size', String(params.size ?? 20));

    const response = await api.get<ApiResponse<PageResponse<StockMovement>>>(
      `${endpoints.inventory}/${inventoryItemId}/movements?${searchParams.toString()}`,
      { token }
    );
    return response.data;
  },
};
