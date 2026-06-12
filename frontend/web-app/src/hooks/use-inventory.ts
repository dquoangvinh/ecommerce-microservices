'use client';

import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { inventoryApi } from '@/lib/api/inventory';
import type {
  AdjustStockRequest,
  CreateInventoryRequest,
  InventoryStatus,
} from '@/types';

// ============================================
// Query Keys
// ============================================

export interface InventoryListParams {
  search?: string;
  status?: InventoryStatus;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export const inventoryKeys = {
  all: ['inventory'] as const,
  lists: () => [...inventoryKeys.all, 'list'] as const,
  list: (params: InventoryListParams) => [...inventoryKeys.lists(), params] as const,
  stats: () => [...inventoryKeys.all, 'stats'] as const,
  detail: (id: string) => [...inventoryKeys.all, 'detail', id] as const,
  byProduct: (productId: string) => [...inventoryKeys.all, 'product', productId] as const,
  availability: (productId: string) => [...inventoryKeys.all, 'availability', productId] as const,
  movements: (id: string, page: number, size: number) =>
    [...inventoryKeys.all, 'movements', id, page, size] as const,
};

// ============================================
// Inventory Query Hooks
// ============================================

/**
 * Paginated inventory list for admin. Opt-in refetchOnWindowFocus because
 * stock mutates when customers place orders — admin wants fresh data on
 * tab switch back. staleTime 30s keeps idle cost near zero.
 */
export function useInventoryList(params: InventoryListParams) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: inventoryKeys.list(params),
    queryFn: () => inventoryApi.search(params, session?.accessToken),
    enabled: !!session?.accessToken,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}

/**
 * Inventory stats (counts by status). Same freshness rationale as list.
 */
export function useInventoryStats() {
  const { data: session } = useSession();

  return useQuery({
    queryKey: inventoryKeys.stats(),
    queryFn: () => inventoryApi.getStats(session?.accessToken),
    enabled: !!session?.accessToken,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Get inventory by ID
 */
export function useInventoryItem(id: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: inventoryKeys.detail(id ?? ''),
    queryFn: () => inventoryApi.getById(id!, session?.accessToken),
    enabled: !!id && !!session?.accessToken,
  });
}

/**
 * Get inventory by product ID
 */
export function useInventoryByProduct(productId: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: inventoryKeys.byProduct(productId ?? ''),
    queryFn: () => inventoryApi.getByProductId(productId!, session?.accessToken),
    enabled: !!productId && !!session?.accessToken,
  });
}

/**
 * Stock movement history for an inventory item. Only fetches when id is set
 * (sheet opens). keepPreviousData so pagination doesn't flash empty.
 */
export function useStockMovements(
  inventoryItemId: string | undefined,
  page: number = 0,
  size: number = 20,
) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: inventoryKeys.movements(inventoryItemId ?? '', page, size),
    queryFn: () => inventoryApi.getMovements(
      inventoryItemId!,
      { page, size },
      session?.accessToken,
    ),
    enabled: !!inventoryItemId && !!session?.accessToken,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/**
 * Check stock availability for a product
 */
export function useStockAvailability(productId: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: inventoryKeys.availability(productId ?? ''),
    queryFn: () => inventoryApi.checkAvailability(productId!, session?.accessToken),
    enabled: !!productId,
  });
}

// ============================================
// Inventory Mutation Hooks
// ============================================

/**
 * Create inventory item
 */
export function useCreateInventory() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: (data: CreateInventoryRequest) =>
      inventoryApi.create(data, session?.accessToken),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.byProduct(data.productId),
      });
    },
  });
}

/**
 * Adjust stock
 */
export function useAdjustStock() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: (data: AdjustStockRequest) =>
      inventoryApi.adjustStock(data, session?.accessToken),
    onSuccess: (data) => {
      // inventoryKeys.all is the root — invalidates list, stats, detail, byProduct, availability in one call
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.byProduct(data.productId),
      });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.availability(data.productId),
      });
    },
  });
}

/**
 * Reserve stock
 */
export function useReserveStock() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: (data: { productId: string; warehouseId: string; quantity: number; orderId: string }) =>
      inventoryApi.reserveStock(data, session?.accessToken),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.byProduct(variables.productId),
      });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.availability(variables.productId),
      });
    },
  });
}

/**
 * Confirm reservation
 */
export function useConfirmReservation() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: (orderId: string) =>
      inventoryApi.confirmReservation(orderId, session?.accessToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    },
  });
}

/**
 * Release reservation
 */
export function useReleaseReservation() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason?: string }) =>
      inventoryApi.releaseReservation(orderId, reason, session?.accessToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    },
  });
}

// ============================================
// Utility Hooks
// ============================================

/**
 * Invalidate inventory queries
 */
export function useInvalidateInventory() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () =>
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
    invalidateProduct: (productId: string) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.byProduct(productId),
      });
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.availability(productId),
      });
    },
  };
}
