'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { paymentsApi } from '@/lib/api';

// ==================== Query Keys ====================

export const paymentKeys = {
  all: ['payments'] as const,
  lists: () => [...paymentKeys.all, 'list'] as const,
  list: (page: number, size: number) =>
    [...paymentKeys.lists(), { page, size }] as const,
  details: () => [...paymentKeys.all, 'detail'] as const,
  detail: (id: string) => [...paymentKeys.details(), id] as const,
  byOrder: (orderId: string) => [...paymentKeys.all, 'order', orderId] as const,
};

// ==================== Query Hooks ====================

/**
 * Hook to fetch all payments with pagination
 */
export function usePayments(page = 0, size = 20, status?: string) {
  const { data: session } = useSession();
  const token = session?.accessToken;

  return useQuery({
    queryKey: [...paymentKeys.lists(), { page, size, status }],
    queryFn: () => paymentsApi.getAll(page, size, status, token),
    enabled: !!token,
    staleTime: 30 * 1000, // 30 seconds
  });
}

/**
 * Hook to fetch payment by ID
 */
export function usePayment(id: string) {
  return useQuery({
    queryKey: paymentKeys.detail(id),
    queryFn: () => paymentsApi.getById(id),
    enabled: !!id,
  });
}

/**
 * Hook to fetch payment by order ID
 */
export function usePaymentByOrder(orderId: string) {
  return useQuery({
    queryKey: paymentKeys.byOrder(orderId),
    queryFn: () => paymentsApi.getByOrderId(orderId),
    enabled: !!orderId,
  });
}

// ==================== Utility Hooks ====================

/**
 * Hook to get invalidate functions
 */
export function useInvalidatePayments() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () =>
      queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
    invalidateList: () =>
      queryClient.invalidateQueries({ queryKey: paymentKeys.lists() }),
    invalidatePayment: (id: string) =>
      queryClient.invalidateQueries({ queryKey: paymentKeys.detail(id) }),
  };
}
