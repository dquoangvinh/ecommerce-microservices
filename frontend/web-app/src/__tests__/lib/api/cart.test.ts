/**
 * Unit tests for Cart API Client
 *
 * Tests the cartApi module including:
 * - Correct endpoint calls
 * - Auth header passing
 * - Request body structure
 * - Response handling
 * - Error handling for network failures
 */

import { cartApi } from '@/lib/api/cart';
import { api, ApiError } from '@/lib/api/client';
import type { Cart, ApiResponse } from '@/types';

// Mock the api client
jest.mock('@/lib/api/client', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
  ApiError: class ApiError extends Error {
    constructor(
      public status: number,
      public statusText: string,
      public data?: unknown
    ) {
      super(`API Error: ${status} ${statusText}`);
      this.name = 'ApiError';
    }
  },
}));

// Mock config
jest.mock('@/config', () => ({
  config: {
    endpoints: {
      cart: '/api/v1/cart',
    },
  },
}));

const mockApi = api as jest.Mocked<typeof api>;

describe('cartApi', () => {
  // Sample test data
  const mockToken = 'test-access-token';

  const mockCartItem = {
    id: 'item-1',
    productId: 'product-123',
    productName: 'Test Product',
    productImage: '/images/product.jpg',
    price: 100000,
    quantity: 2,
    subtotal: 200000,
  };

  const mockCart: Cart = {
    id: 'cart-1',
    userId: 'user-1',
    items: [mockCartItem],
    totalItems: 2,
    totalAmount: 200000,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const mockApiResponse: ApiResponse<Cart> = {
    success: true,
    data: mockCart,
    timestamp: '2026-01-01T00:00:00Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('get (getCart)', () => {
    it('should call correct endpoint', async () => {
      mockApi.get.mockResolvedValueOnce(mockApiResponse);

      await cartApi.get(mockToken);

      expect(mockApi.get).toHaveBeenCalledWith('/api/v1/cart', { token: mockToken });
    });

    it('should pass auth token in request options', async () => {
      mockApi.get.mockResolvedValueOnce(mockApiResponse);

      await cartApi.get(mockToken);

      const callArgs = mockApi.get.mock.calls[0];
      expect(callArgs[1]).toEqual({ token: mockToken });
    });

    it('should handle 200 response correctly', async () => {
      mockApi.get.mockResolvedValueOnce(mockApiResponse);

      const result = await cartApi.get(mockToken);

      expect(result).toEqual(mockApiResponse);
      expect(result.data).toEqual(mockCart);
      expect(result.success).toBe(true);
    });

    it('should handle 401 unauthorized response', async () => {
      const unauthorizedError = new ApiError(401, 'Unauthorized', {
        message: 'Invalid or expired token',
      });
      mockApi.get.mockRejectedValueOnce(unauthorizedError);

      try {
        await cartApi.get(mockToken);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(401);
        expect((error as ApiError).statusText).toBe('Unauthorized');
      }
    });

    it('should handle empty cart (204 or empty response)', async () => {
      const emptyResponse: ApiResponse<Cart> = {
        success: true,
        data: {
          id: 'cart-empty',
          userId: 'user-1',
          items: [],
          totalItems: 0,
          totalAmount: 0,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.get.mockResolvedValueOnce(emptyResponse);

      const result = await cartApi.get(mockToken);

      expect(result.data.items).toHaveLength(0);
      expect(result.data.totalAmount).toBe(0);
    });
  });

  describe('addItem', () => {
    const newItem = { productId: 'product-456', quantity: 3 };

    it('should call correct endpoint', async () => {
      mockApi.post.mockResolvedValueOnce(mockApiResponse);

      await cartApi.addItem(newItem, mockToken);

      expect(mockApi.post).toHaveBeenCalledWith(
        '/api/v1/cart/items',
        newItem,
        { token: mockToken }
      );
    });

    it('should send correct request body', async () => {
      mockApi.post.mockResolvedValueOnce(mockApiResponse);

      await cartApi.addItem(newItem, mockToken);

      const callArgs = mockApi.post.mock.calls[0];
      expect(callArgs[1]).toEqual({
        productId: 'product-456',
        quantity: 3,
      });
    });

    it('should pass auth token in request options', async () => {
      mockApi.post.mockResolvedValueOnce(mockApiResponse);

      await cartApi.addItem(newItem, mockToken);

      const callArgs = mockApi.post.mock.calls[0];
      expect(callArgs[2]).toEqual({ token: mockToken });
    });

    it('should return updated cart after adding item', async () => {
      const updatedCart = {
        ...mockCart,
        items: [
          ...mockCart.items,
          { ...mockCartItem, id: 'item-2', productId: 'product-456' },
        ],
        totalItems: 5,
        totalAmount: 400000,
      };
      const updatedResponse: ApiResponse<Cart> = {
        success: true,
        data: updatedCart,
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.post.mockResolvedValueOnce(updatedResponse);

      const result = await cartApi.addItem(newItem, mockToken);

      expect(result.data.items).toHaveLength(2);
      expect(result.data.totalItems).toBe(5);
    });

    it('should handle 400 bad request (invalid product)', async () => {
      const badRequestError = new ApiError(400, 'Bad Request', {
        message: 'Product not found',
      });
      mockApi.post.mockRejectedValueOnce(badRequestError);

      try {
        await cartApi.addItem(newItem, mockToken);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(400);
      }
    });
  });

  describe('updateItem', () => {
    const productId = 'product-123';
    const newQuantity = 5;

    it('should call correct endpoint', async () => {
      mockApi.put.mockResolvedValueOnce(mockApiResponse);

      await cartApi.updateItem(productId, newQuantity, mockToken);

      expect(mockApi.put).toHaveBeenCalledWith(
        `/api/v1/cart/items/${productId}`,
        { quantity: newQuantity },
        { token: mockToken }
      );
    });

    it('should send quantity in request body', async () => {
      mockApi.put.mockResolvedValueOnce(mockApiResponse);

      await cartApi.updateItem(productId, newQuantity, mockToken);

      const callArgs = mockApi.put.mock.calls[0];
      expect(callArgs[1]).toEqual({ quantity: 5 });
    });

    it('should pass auth token in request options', async () => {
      mockApi.put.mockResolvedValueOnce(mockApiResponse);

      await cartApi.updateItem(productId, newQuantity, mockToken);

      const callArgs = mockApi.put.mock.calls[0];
      expect(callArgs[2]).toEqual({ token: mockToken });
    });

    it('should return updated cart with new quantity', async () => {
      const updatedCart = {
        ...mockCart,
        items: [{ ...mockCartItem, quantity: 5, subtotal: 500000 }],
        totalItems: 5,
        totalAmount: 500000,
      };
      const updatedResponse: ApiResponse<Cart> = {
        success: true,
        data: updatedCart,
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.put.mockResolvedValueOnce(updatedResponse);

      const result = await cartApi.updateItem(productId, newQuantity, mockToken);

      expect(result.data.items[0].quantity).toBe(5);
      expect(result.data.totalAmount).toBe(500000);
    });

    it('should handle 404 not found (item not in cart)', async () => {
      const notFoundError = new ApiError(404, 'Not Found', {
        message: 'Item not found in cart',
      });
      mockApi.put.mockRejectedValueOnce(notFoundError);

      await expect(
        cartApi.updateItem(productId, newQuantity, mockToken)
      ).rejects.toThrow(ApiError);
    });
  });

  describe('removeItem', () => {
    const productId = 'product-123';

    it('should call correct endpoint', async () => {
      mockApi.delete.mockResolvedValueOnce(mockApiResponse);

      await cartApi.removeItem(productId, mockToken);

      expect(mockApi.delete).toHaveBeenCalledWith(
        `/api/v1/cart/items/${productId}`,
        { token: mockToken }
      );
    });

    it('should pass auth token in request options', async () => {
      mockApi.delete.mockResolvedValueOnce(mockApiResponse);

      await cartApi.removeItem(productId, mockToken);

      const callArgs = mockApi.delete.mock.calls[0];
      expect(callArgs[1]).toEqual({ token: mockToken });
    });

    it('should return updated cart after removing item', async () => {
      const updatedCart = {
        ...mockCart,
        items: [],
        totalItems: 0,
        totalAmount: 0,
      };
      const updatedResponse: ApiResponse<Cart> = {
        success: true,
        data: updatedCart,
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.delete.mockResolvedValueOnce(updatedResponse);

      const result = await cartApi.removeItem(productId, mockToken);

      expect(result.data.items).toHaveLength(0);
      expect(result.data.totalAmount).toBe(0);
    });

    it('should handle 404 not found (item not in cart)', async () => {
      const notFoundError = new ApiError(404, 'Not Found', {
        message: 'Item not found in cart',
      });
      mockApi.delete.mockRejectedValueOnce(notFoundError);

      await expect(cartApi.removeItem(productId, mockToken)).rejects.toThrow(
        ApiError
      );
    });
  });

  describe('clear (clearCart)', () => {
    it('should call correct endpoint', async () => {
      const emptyResponse: ApiResponse<void> = {
        success: true,
        data: undefined,
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.delete.mockResolvedValueOnce(emptyResponse);

      await cartApi.clear(mockToken);

      expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/cart', { token: mockToken });
    });

    it('should pass auth token in request options', async () => {
      const emptyResponse: ApiResponse<void> = {
        success: true,
        data: undefined,
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.delete.mockResolvedValueOnce(emptyResponse);

      await cartApi.clear(mockToken);

      const callArgs = mockApi.delete.mock.calls[0];
      expect(callArgs[1]).toEqual({ token: mockToken });
    });

    it('should return void response on success', async () => {
      const emptyResponse: ApiResponse<void> = {
        success: true,
        data: undefined,
        timestamp: '2026-01-01T00:00:00Z',
      };
      mockApi.delete.mockResolvedValueOnce(emptyResponse);

      const result = await cartApi.clear(mockToken);

      expect(result.success).toBe(true);
      expect(result.data).toBeUndefined();
    });
  });

  describe('Error Handling', () => {
    it('should propagate network errors', async () => {
      const networkError = new TypeError('Failed to fetch');
      mockApi.get.mockRejectedValueOnce(networkError);

      try {
        await cartApi.get(mockToken);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(TypeError);
        expect((error as Error).message).toBe('Failed to fetch');
      }
    });

    it('should propagate 500 server errors', async () => {
      const serverError = new ApiError(500, 'Internal Server Error', {
        message: 'Database connection failed',
      });
      mockApi.get.mockRejectedValueOnce(serverError);

      try {
        await cartApi.get(mockToken);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(500);
      }
    });

    it('should propagate 503 service unavailable errors', async () => {
      const serviceUnavailableError = new ApiError(503, 'Service Unavailable', {
        message: 'Cart service is temporarily unavailable',
      });
      mockApi.post.mockRejectedValueOnce(serviceUnavailableError);

      await expect(
        cartApi.addItem({ productId: 'p1', quantity: 1 }, mockToken)
      ).rejects.toThrow(ApiError);
    });

    it('should propagate timeout errors', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.name = 'TimeoutError';
      mockApi.get.mockRejectedValueOnce(timeoutError);

      await expect(cartApi.get(mockToken)).rejects.toThrow('Request timeout');
    });

    it('should handle 429 rate limit errors', async () => {
      const rateLimitError = new ApiError(429, 'Too Many Requests', {
        message: 'Rate limit exceeded',
        retryAfter: 60,
      });
      mockApi.post.mockRejectedValueOnce(rateLimitError);

      try {
        await cartApi.addItem({ productId: 'p1', quantity: 1 }, mockToken);
        fail('Expected error to be thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(429);
      }
    });
  });

  describe('Edge Cases', () => {
    it('should handle adding item with quantity 1', async () => {
      mockApi.post.mockResolvedValueOnce(mockApiResponse);

      await cartApi.addItem({ productId: 'p1', quantity: 1 }, mockToken);

      const callArgs = mockApi.post.mock.calls[0];
      expect(callArgs[1]).toEqual({ productId: 'p1', quantity: 1 });
    });

    it('should handle productId with special characters', async () => {
      const specialProductId = 'product-123-abc_def';
      mockApi.put.mockResolvedValueOnce(mockApiResponse);

      await cartApi.updateItem(specialProductId, 2, mockToken);

      expect(mockApi.put).toHaveBeenCalledWith(
        `/api/v1/cart/items/${specialProductId}`,
        { quantity: 2 },
        { token: mockToken }
      );
    });

    it('should handle very long token', async () => {
      const longToken = 'a'.repeat(1000);
      mockApi.get.mockResolvedValueOnce(mockApiResponse);

      await cartApi.get(longToken);

      expect(mockApi.get).toHaveBeenCalledWith('/api/v1/cart', {
        token: longToken,
      });
    });

    it('should handle large quantity update', async () => {
      mockApi.put.mockResolvedValueOnce(mockApiResponse);

      await cartApi.updateItem('product-1', 999, mockToken);

      const callArgs = mockApi.put.mock.calls[0];
      expect(callArgs[1]).toEqual({ quantity: 999 });
    });
  });
});
