'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { addressesApi } from '@/lib/api/addresses';
import type { CreateAddressRequest, UpdateAddressRequest } from '@/types';

// ==================== Query Keys ====================

export const addressKeys = {
  all: ['addresses'] as const,
  lists: () => [...addressKeys.all, 'list'] as const,
  list: () => [...addressKeys.lists(), 'me'] as const,
};

// ==================== Query Hooks ====================

/**
 * Hook to fetch all addresses for the authenticated user.
 * Uses /users/me/addresses — server extracts identity from JWT.
 */
export function useAddresses() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  return useQuery({
    queryKey: addressKeys.list(),
    queryFn: () => addressesApi.getAll(token),
    enabled: !!token,
    staleTime: 60 * 1000, // 1 minute
  });
}

// ==================== Mutation Hooks ====================

/**
 * Hook to create a new address
 */
export function useCreateAddress() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateAddressRequest) =>
      addressesApi.create(request, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: addressKeys.list() });
    },
  });
}

/**
 * Hook to update an existing address
 */
export function useUpdateAddress() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      addressId,
      request,
    }: {
      addressId: string;
      request: UpdateAddressRequest;
    }) => addressesApi.update(addressId, request, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: addressKeys.list() });
    },
  });
}

/**
 * Hook to delete an address
 */
export function useDeleteAddress() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (addressId: string) =>
      addressesApi.delete(addressId, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: addressKeys.list() });
    },
  });
}

// ==================== Utility Hooks ====================

/**
 * Hook to get invalidate functions for address queries
 */
export function useInvalidateAddresses() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () =>
      queryClient.invalidateQueries({ queryKey: addressKeys.all }),
    invalidateList: () =>
      queryClient.invalidateQueries({ queryKey: addressKeys.list() }),
  };
}
