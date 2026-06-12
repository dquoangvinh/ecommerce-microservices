import { api } from './client';
import type {
  ApiResponse,
  ChangePasswordRequest,
} from '@/types';

// ==================== Password Management API ====================

/**
 * Change password for the authenticated user
 */
export async function changePassword(
  request: ChangePasswordRequest,
  token?: string
): Promise<void> {
  await api.put<ApiResponse<void>>(
    '/api/v1/users/me/password',
    request,
    { token }
  );
}

// ==================== Exports ====================

export const securityApi = {
  changePassword,
};
