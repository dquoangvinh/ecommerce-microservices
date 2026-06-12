'use client';

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { adminUsersApi } from '@/lib/api/admin-users';
import { adminOrdersApi } from '@/lib/api/orders';
import { STALE_TIME, CACHE_TIME } from '@/components/providers';
import type {
  AdminUserFilters,
  UpdateUserRequest,
} from '@/types';

// Query keys for cache management
export const adminUserKeys = {
  all: ['admin-users'] as const,
  lists: () => [...adminUserKeys.all, 'list'] as const,
  list: (filters?: AdminUserFilters) => [...adminUserKeys.lists(), filters] as const,
  detail: (userId: string) => [...adminUserKeys.all, 'detail', userId] as const,
  addresses: (userId: string) => [...adminUserKeys.all, 'addresses', userId] as const,
  orders: (userId: string, size: number) =>
    [...adminUserKeys.all, 'orders', userId, size] as const,
};

// ==================== Query Hooks ====================

/**
 * Fetch users with filters and pagination
 */
export function useAdminUsers(
  filters?: AdminUserFilters,
  options?: { page?: number; size?: number }
) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: [...adminUserKeys.list(filters), options],
    queryFn: async () => {
      const response = await adminUsersApi.getUsers(
        filters,
        { page: options?.page ?? 0, size: options?.size ?? 20 },
        session?.accessToken
      );
      return response.data ?? {
        content: [],
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
        page: 0,
        size: 20,
      };
    },
    enabled: !!session?.accessToken,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch a single user by ID
 */
export function useAdminUser(userId: string | null | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: adminUserKeys.detail(userId || ''),
    queryFn: async () => {
      const response = await adminUsersApi.getById(userId!, session?.accessToken);
      return response.data ?? null;
    },
    enabled: !!userId && !!session?.accessToken,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch order history for a specific user (admin view).
 * Returns a first page of orders from the order-service; size controls how many
 * are requested. Increase size to load more (the UserOrderHistory component's
 * "Tải thêm" button wires onLoadMore to this).
 */
export function useAdminUserOrders(
  userId: string | null | undefined,
  size: number = 10
) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: adminUserKeys.orders(userId || '', size),
    queryFn: async () => {
      const response = await adminOrdersApi.getByUserId(
        userId!,
        { page: 0, size },
        session?.accessToken
      );
      return response.data ?? null;
    },
    enabled: !!userId && !!session?.accessToken,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

// ==================== Mutation Hooks ====================

/**
 * Fetch user addresses
 */
export function useUserAddresses(userId: string | null | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: adminUserKeys.addresses(userId || ''),
    queryFn: async () => {
      const response = await adminUsersApi.getAddresses(userId!, session?.accessToken);
      return response.data ?? [];
    },
    enabled: !!userId && !!session?.accessToken,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Update user profile (admin)
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: async ({
      userId,
      data,
    }: {
      userId: string;
      data: UpdateUserRequest;
    }) => {
      const response = await adminUsersApi.updateUser(userId, data, session?.accessToken);
      return response.data;
    },
    onSuccess: (_, { userId }) => {
      queryClient.invalidateQueries({ queryKey: adminUserKeys.detail(userId) });
      queryClient.invalidateQueries({ queryKey: adminUserKeys.lists() });
    },
  });
}

// ==================== Utility Hooks ====================

/**
 * Invalidate admin user caches
 */
export function useInvalidateAdminUsers() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () =>
      queryClient.invalidateQueries({ queryKey: adminUserKeys.all }),
    invalidateLists: () =>
      queryClient.invalidateQueries({ queryKey: adminUserKeys.lists() }),
    invalidateUser: (userId: string) => {
      queryClient.invalidateQueries({ queryKey: adminUserKeys.detail(userId) });
      queryClient.invalidateQueries({ queryKey: adminUserKeys.addresses(userId) });
    },
  };
}
