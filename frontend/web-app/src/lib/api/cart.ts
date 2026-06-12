import { config } from '@/config';
import { api } from './client';
import type { Cart, ApiResponse } from '@/types';

const { endpoints } = config;

export const cartApi = {
  get: async (token: string): Promise<ApiResponse<Cart>> => {
    return api.get(endpoints.cart, { token });
  },

  addItem: async (
    item: { productId: string; quantity: number },
    token: string
  ): Promise<ApiResponse<Cart>> => {
    return api.post(`${endpoints.cart}/items`, item, { token });
  },

  updateItem: async (
    productId: string,
    quantity: number,
    token: string
  ): Promise<ApiResponse<Cart>> => {
    return api.put(`${endpoints.cart}/items/${productId}`, { quantity }, { token });
  },

  removeItem: async (productId: string, token: string): Promise<ApiResponse<Cart>> => {
    return api.delete(`${endpoints.cart}/items/${productId}`, { token });
  },

  clear: async (token: string): Promise<ApiResponse<void>> => {
    return api.delete(endpoints.cart, { token });
  },
};
