import { api } from './client';
import type {
  ApiResponse,
  UserAddress,
  CreateAddressRequest,
  UpdateAddressRequest,
} from '@/types';

// ==================== Address API (/users/me pattern) ====================
// Server extracts user identity from the JWT — no userId in the path.

const BASE = '/api/v1/users/me/addresses';

export async function getUserAddresses(
  token?: string
): Promise<UserAddress[]> {
  const response = await api.get<ApiResponse<UserAddress[]>>(BASE, { token });
  return response.data;
}

export async function createAddress(
  request: CreateAddressRequest,
  token?: string
): Promise<UserAddress> {
  const response = await api.post<ApiResponse<UserAddress>>(
    BASE,
    request,
    { token }
  );
  return response.data;
}

export async function updateAddress(
  addressId: string,
  request: UpdateAddressRequest,
  token?: string
): Promise<UserAddress> {
  const response = await api.put<ApiResponse<UserAddress>>(
    `${BASE}/${addressId}`,
    request,
    { token }
  );
  return response.data;
}

export async function deleteAddress(
  addressId: string,
  token?: string
): Promise<void> {
  await api.delete<ApiResponse<void>>(`${BASE}/${addressId}`, { token });
}

// ==================== Exports ====================

export const addressesApi = {
  getAll: getUserAddresses,
  create: createAddress,
  update: updateAddress,
  delete: deleteAddress,
};
