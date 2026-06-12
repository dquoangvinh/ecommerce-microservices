/**
 * Unit tests for use-cart.ts hook
 *
 * Tests the useCart custom hook including:
 * - Session authentication state handling
 * - Cart store integration
 * - Automatic token passing
 * - Computed values (itemCount, totalAmount, isEmpty)
 * - Auth state sync with cart store
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { useCart, createCartItem } from '@/hooks/use-cart';
import { useSession } from 'next-auth/react';
import { useCartStore } from '@/stores/cart-store';
import {
  createMockCart,
  createMockCartItem,
  createMockSession,
  createMockProduct,
} from '../utils/mock-data';

// Mock next-auth/react
jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
}));

// Mock cart store
jest.mock('@/stores/cart-store', () => ({
  useCartStore: jest.fn(),
}));

const mockUseSession = useSession as jest.Mock;
const mockUseCartStore = useCartStore as jest.Mock;

describe('useCart', () => {
  // Default mock implementations
  const mockSetAuthenticated = jest.fn();
  const mockFetchCart = jest.fn();
  const mockAddItem = jest.fn();
  const mockUpdateQuantity = jest.fn();
  const mockRemoveItem = jest.fn();
  const mockClearCart = jest.fn();
  const mockSetError = jest.fn();

  const createMockStoreState = (overrides = {}) => ({
    cart: null,
    isLoading: false,
    isSyncing: false,
    error: null,
    isAuthenticated: false,
    setAuthenticated: mockSetAuthenticated,
    fetchCart: mockFetchCart,
    addItem: mockAddItem,
    updateItemQuantity: mockUpdateQuantity,
    removeItem: mockRemoveItem,
    clearCart: mockClearCart,
    setError: mockSetError,
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Default: unauthenticated session
    mockUseSession.mockReturnValue({
      data: null,
      status: 'unauthenticated',
    });

    // Default: empty cart store
    mockUseCartStore.mockReturnValue(createMockStoreState());
  });

  describe('Initial State', () => {
    it('should return initial state when unauthenticated', () => {
      const { result } = renderHook(() => useCart());

      expect(result.current.cart).toBeNull();
      expect(result.current.items).toEqual([]);
      expect(result.current.itemCount).toBe(0);
      expect(result.current.totalAmount).toBe(0);
      expect(result.current.isEmpty).toBe(true);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isSyncing).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should return loading state when session is loading', () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'loading',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({ isLoading: true }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isLoading).toBe(true);
    });
  });

  describe('Authentication State Sync', () => {
    it('should call setAuthenticated when session becomes authenticated', () => {
      const mockToken = 'mock-access-token';
      const mockSession = createMockSession({ accessToken: mockToken });

      mockUseSession.mockReturnValue({
        data: mockSession,
        status: 'authenticated',
      });

      renderHook(() => useCart());

      // Should have called setAuthenticated with true and token
      expect(mockSetAuthenticated).toHaveBeenCalledWith(true, mockToken);
    });

    it('should call setAuthenticated with false when session is unauthenticated', () => {
      // Start with authenticated
      mockUseSession.mockReturnValue({
        data: createMockSession(),
        status: 'authenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({ isAuthenticated: true }));

      const { rerender } = renderHook(() => useCart());

      // Switch to unauthenticated
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({ isAuthenticated: false }));

      rerender();

      expect(mockSetAuthenticated).toHaveBeenCalledWith(false, undefined);
    });

    it('should not call setAuthenticated if auth state has not changed', () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({ isAuthenticated: false }));

      const { rerender } = renderHook(() => useCart());

      // Clear mocks after initial render
      mockSetAuthenticated.mockClear();

      // Rerender with same state
      rerender();

      // Should not have called setAuthenticated again
      expect(mockSetAuthenticated).not.toHaveBeenCalled();
    });
  });

  describe('Cart Fetching', () => {
    it('should fetch cart when authenticated and cart is null', () => {
      const mockToken = 'mock-access-token';
      mockUseSession.mockReturnValue({
        data: createMockSession({ accessToken: mockToken }),
        status: 'authenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
        isLoading: false,
      }));

      renderHook(() => useCart());

      expect(mockFetchCart).toHaveBeenCalledWith(mockToken);
    });

    it('should NOT fetch cart when already loading', () => {
      const mockToken = 'mock-access-token';
      mockUseSession.mockReturnValue({
        data: createMockSession({ accessToken: mockToken }),
        status: 'authenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
        isLoading: true, // Already loading
      }));

      renderHook(() => useCart());

      expect(mockFetchCart).not.toHaveBeenCalled();
    });

    it('should NOT fetch cart when cart already exists', () => {
      const mockToken = 'mock-access-token';
      const mockCart = createMockCart();

      mockUseSession.mockReturnValue({
        data: createMockSession({ accessToken: mockToken }),
        status: 'authenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: mockCart,
        isLoading: false,
      }));

      renderHook(() => useCart());

      expect(mockFetchCart).not.toHaveBeenCalled();
    });

    it('should NOT fetch cart when unauthenticated', () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
        isLoading: false,
      }));

      renderHook(() => useCart());

      expect(mockFetchCart).not.toHaveBeenCalled();
    });
  });

  describe('Wrapper Functions', () => {
    const mockToken = 'mock-access-token';

    beforeEach(() => {
      mockUseSession.mockReturnValue({
        data: createMockSession({ accessToken: mockToken }),
        status: 'authenticated',
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: createMockCart(),
      }));
    });

    it('should pass token to addItem', async () => {
      const { result } = renderHook(() => useCart());
      const mockItem = createMockCartItem();

      await act(async () => {
        await result.current.addItem(mockItem);
      });

      expect(mockAddItem).toHaveBeenCalledWith(mockItem, mockToken);
    });

    it('should pass token to updateQuantity', async () => {
      const { result } = renderHook(() => useCart());
      const productId = 'product-1';
      const quantity = 5;

      await act(async () => {
        await result.current.updateQuantity(productId, quantity);
      });

      expect(mockUpdateQuantity).toHaveBeenCalledWith(productId, quantity, mockToken);
    });

    it('should pass token to removeItem', async () => {
      const { result } = renderHook(() => useCart());
      const productId = 'product-1';

      await act(async () => {
        await result.current.removeItem(productId);
      });

      expect(mockRemoveItem).toHaveBeenCalledWith(productId, mockToken);
    });

    it('should pass token to clearCart', async () => {
      const { result } = renderHook(() => useCart());

      await act(async () => {
        await result.current.clearCart();
      });

      expect(mockClearCart).toHaveBeenCalledWith(mockToken);
    });

    it('should call setError with null on dismissError', () => {
      const { result } = renderHook(() => useCart());

      act(() => {
        result.current.dismissError();
      });

      expect(mockSetError).toHaveBeenCalledWith(null);
    });
  });

  describe('Computed Values', () => {
    it('should compute itemCount from cart', () => {
      const mockCart = createMockCart({
        totalItems: 5,
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: mockCart,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.itemCount).toBe(5);
    });

    it('should return 0 itemCount when cart is null', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.itemCount).toBe(0);
    });

    it('should compute totalAmount from cart', () => {
      const mockCart = createMockCart({
        totalAmount: 250000,
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: mockCart,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.totalAmount).toBe(250000);
    });

    it('should return 0 totalAmount when cart is null', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.totalAmount).toBe(0);
    });

    it('should compute items from cart', () => {
      const mockItems = [
        createMockCartItem({ productId: '1' }),
        createMockCartItem({ productId: '2' }),
      ];
      const mockCart = createMockCart({ items: mockItems });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: mockCart,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.items).toHaveLength(2);
      expect(result.current.items[0].productId).toBe('1');
      expect(result.current.items[1].productId).toBe('2');
    });

    it('should return empty array for items when cart is null', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.items).toEqual([]);
    });

    it('should compute isEmpty as true when items is empty', () => {
      const mockCart = createMockCart({ items: [] });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: mockCart,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isEmpty).toBe(true);
    });

    it('should compute isEmpty as false when items exist', () => {
      const mockCart = createMockCart({
        items: [createMockCartItem()],
      });
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: mockCart,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isEmpty).toBe(false);
    });

    it('should compute isEmpty as true when cart is null', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        cart: null,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isEmpty).toBe(true);
    });
  });

  describe('Loading States', () => {
    it('should combine isLoading and isSyncing', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        isLoading: false,
        isSyncing: true,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isLoading).toBe(true);
    });

    it('should be loading when isLoading is true', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        isLoading: true,
        isSyncing: false,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isLoading).toBe(true);
    });

    it('should not be loading when both are false', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        isLoading: false,
        isSyncing: false,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isLoading).toBe(false);
    });

    it('should expose isSyncing separately', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        isLoading: false,
        isSyncing: true,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.isSyncing).toBe(true);
    });
  });

  describe('Error State', () => {
    it('should expose error from store', () => {
      const errorMessage = 'Failed to add item';
      mockUseCartStore.mockReturnValue(createMockStoreState({
        error: errorMessage,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.error).toBe(errorMessage);
    });

    it('should have null error when no error', () => {
      mockUseCartStore.mockReturnValue(createMockStoreState({
        error: null,
      }));

      const { result } = renderHook(() => useCart());

      expect(result.current.error).toBeNull();
    });
  });

  describe('isAuthenticated', () => {
    it('should return true when session status is authenticated', () => {
      mockUseSession.mockReturnValue({
        data: createMockSession(),
        status: 'authenticated',
      });

      const { result } = renderHook(() => useCart());

      expect(result.current.isAuthenticated).toBe(true);
    });

    it('should return false when session status is unauthenticated', () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'unauthenticated',
      });

      const { result } = renderHook(() => useCart());

      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should return false when session status is loading', () => {
      mockUseSession.mockReturnValue({
        data: null,
        status: 'loading',
      });

      const { result } = renderHook(() => useCart());

      expect(result.current.isAuthenticated).toBe(false);
    });
  });
});

describe('createCartItem', () => {
  it('should create CartItem with required fields', () => {
    const product = createMockProduct();
    const result = createCartItem(product);

    expect(result.productId).toBe(product.id);
    expect(result.productName).toBe(product.name);
    expect(result.productSlug).toBe(product.slug);
    expect(result.sku).toBe(product.sku);
    expect(result.price).toBe(product.price);
    expect(result.quantity).toBe(1); // Default quantity
  });

  it('should use primary image when available', () => {
    const product = createMockProduct({
      images: [
        { id: '1', url: 'secondary.jpg', altText: '', sortOrder: 0, primary: false },
        { id: '2', url: 'primary.jpg', altText: '', sortOrder: 1, primary: true },
      ],
    });

    const result = createCartItem(product);

    expect(result.productImage).toBe('primary.jpg');
  });

  it('should use first image when no primary', () => {
    const product = createMockProduct({
      images: [
        { id: '1', url: 'first.jpg', altText: '', sortOrder: 0, primary: false },
        { id: '2', url: 'second.jpg', altText: '', sortOrder: 1, primary: false },
      ],
    });

    const result = createCartItem(product);

    expect(result.productImage).toBe('first.jpg');
  });

  it('should handle missing images', () => {
    const product = createMockProduct({ images: [] });

    const result = createCartItem(product);

    expect(result.productImage).toBeUndefined();
  });

  it('should handle undefined images', () => {
    const product = {
      id: 'test-id',
      name: 'Test',
      slug: 'test',
      sku: 'SKU',
      price: 100,
    };

    const result = createCartItem(product);

    expect(result.productImage).toBeUndefined();
  });

  it('should accept custom quantity', () => {
    const product = createMockProduct();
    const result = createCartItem(product, 5);

    expect(result.quantity).toBe(5);
  });

  it('should default quantity to 1', () => {
    const product = createMockProduct();
    const result = createCartItem(product);

    expect(result.quantity).toBe(1);
  });
});
