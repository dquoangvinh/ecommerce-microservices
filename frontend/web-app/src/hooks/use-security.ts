'use client';

import { useMutation } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { securityApi } from '@/lib/api/security';
import type { ChangePasswordRequest } from '@/types';

// ==================== Query Keys ====================

export const securityKeys = {
  all: ['security'] as const,
};

// ==================== Password Hooks ====================

/**
 * Hook to change password
 */
export function useChangePassword() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  return useMutation({
    mutationFn: (request: ChangePasswordRequest) =>
      securityApi.changePassword(request, token),
  });
}
