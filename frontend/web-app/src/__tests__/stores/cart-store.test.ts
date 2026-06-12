/**
 * Unit tests for cart-store.ts
 *
 * Tests the Zustand cart store including:
 * - Local cart operations (guest user)
 * - Authenticated cart operations (synced with backend)
 * - Optimistic updates and rollback
 * - Race condition prevention
 */

import { act } from '@testing-library/react';
import { useCartStore } from '@/stores/cart-store';
import { cartApi } from '@/lib/api/cart';
import {
  createMockCart,
  createMockCartItem,
  createMockApiResponse,
} from '../utils/mock-data';

// Mock the cart API
jest.mock('@/lib/api/cart', () => ({
  cartApi: {
    get: jest.fn(),
    addItem: jest.fn(),
    updateItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  },
}));

// Mock timers for debounce testing
jest.useFakeTimers();

describe('useCartStore', () => {
  // Reset store and mocks before each test
  beforeEach(() => {
    // Reset zustand store to initial state
    const { setState } = useCartStore;
    setState({
      cart: null,
      isLoading: false,
      isSyncing: false,
      error: null,
      isAuthenticated: false,
      pendingOperations: 0,
    });

    // Clear all mocks
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useCartStore.getState();

      expect(state.cart).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.isSyncing).toBe(false);
      expect(state.error).toBeNull();
      expect(state.isAuthenticated).toBe(false);
      expect(state.pendingOperations).toBe(0);
    });
  });

  describe('setCart', () => {
    it('should set cart and clear error', () => {
      const mockCart = createMockCart();

      act(() => {
        useCartStore.getState().setCart(mockCart);
      });

      const state = useCartStore.getState();
      expect(state.cart).toEqual(mockCart);
      expect(state.error).toBeNull();
    });

    it('should set cart to null', () => {
      // First set a cart
      act(() => {
        useCartStore.getState().setCart(createMockCart());
      });

      // Then clear it
      act(() => {
        useCartStore.getState().setCart(null);
      });

      expect(useCartStore.getState().cart).toBeNull();
    });
  });

  describe('setAuthenticated', () => {
    it('should set authentication state', () => {
      act(() => {
        useCartStore.getState().setAuthenticated(true);
      });

      expect(useCartStore.getState().isAuthenticated).toBe(true);
    });

    it('should trigger cart sync when authenticated with token', async () => {
      const mockCart = createMockCart();
      (cartApi.get as jest.Mock).mockResolvedValueOnce(
        createMockApiResponse(mockCart)
      );

      await act(async () => {
        useCartStore.getState().setAuthenticated(true, 'test-token');
        // Wait for sync to complete
        await jest.runAllTimersAsync();
      });

      expect(cartApi.get).toHaveBeenCalledWith('test-token');
    });
  });

  describe('addItem (Guest User - Local Cart)', () => {
    it('should add item to empty cart', () => {
      const item = createMockCartItem();

      act(() => {
        useCartStore.getState().addItem(item);
      });

      const state = useCartStore.getState();
      expect(state.cart).not.toBeNull();
      expect(state.cart?.items).toHaveLength(1);
      expect(state.cart?.items[0]).toMatchObject(item);
      expect(state.cart?.totalItems).toBe(1);
      expect(state.cart?.totalAmount).toBe(item.price);
    });

    it('should add item to existing cart', () => {
      const existingItem = createMockCartItem({ productId: 'product-1', quantity: 1 });
      const newItem = createMockCartItem({ productId: 'product-2', quantity: 2, price: 50000 });

      // Set initial cart
      act(() => {
        useCartStore.getState().setCart(createMockCart({ items: [existingItem] }));
      });

      // Add new item
      act(() => {
        useCartStore.getState().addItem(newItem);
      });

      const state = useCartStore.getState();
      expect(state.cart?.items).toHaveLength(2);
      expect(state.cart?.totalItems).toBe(3); // 1 + 2
      expect(state.cart?.totalAmount).toBe(200000); // 100000 + 50000*2
    });

    it('should increase quantity when adding existing item', () => {
      const item = createMockCartItem({ quantity: 1 });

      // Add item first time
      act(() => {
        useCartStore.getState().addItem(item);
      });

      // Add same item again
      act(() => {
        useCartStore.getState().addItem({ ...item, quantity: 2 });
      });

      const state = useCartStore.getState();
      expect(state.cart?.items).toHaveLength(1);
      expect(state.cart?.items[0].quantity).toBe(3); // 1 + 2
    });
  });

  describe('addItem (Authenticated User - Backend Sync)', () => {
    beforeEach(() => {
      act(() => {
        useCartStore.setState({ isAuthenticated: true });
      });
    });

    it('should sync with backend when authenticated', async () => {
      const item = createMockCartItem();
      const mockResponseCart = createMockCart({ items: [item] });

      (cartApi.addItem as jest.Mock).mockResolvedValueOnce(
        createMockApiResponse(mockResponseCart)
      );

      await act(async () => {
        await useCartStore.getState().addItem(item, 'test-token');
      });

      expect(cartApi.addItem).toHaveBeenCalledWith(
        { productId: item.productId, quantity: item.quantity },
        'test-token'
      );
    });

    it('should rollback on API error', async () => {
      const existingCart = createMockCart();
      act(() => {
        useCartStore.getState().setCart(existingCart);
      });

      const newItem = createMockCartItem({ productId: 'product-2' });
      (cartApi.addItem as jest.Mock).mockRejectedValueOnce(new Error('API Error'));

      await act(async () => {
        await useCartStore.getState().addItem(newItem, 'test-token');
      });

      const state = useCartStore.getState();
      // Should rollback to previous cart
      expect(state.cart).toEqual(existingCart);
      expect(state.error).toBe('Failed to add item to cart');
    });
  });

  describe('updateItemQuantity', () => {
    beforeEach(() => {
      const initialCart = createMockCart({
        items: [createMockCartItem({ productId: 'product-1', quantity: 2 })],
      });
      act(() => {
        useCartStore.getState().setCart(initialCart);
      });
    });

    it('should update item quantity locally', () => {
      act(() => {
        useCartStore.getState().updateItemQuantity('product-1', 5);
      });

      const state = useCartStore.getState();
      expect(state.cart?.items[0].quantity).toBe(5);
      expect(state.cart?.totalItems).toBe(5);
    });

    it('should remove item when quantity is 0 or less', async () => {
      await act(async () => {
        await useCartStore.getState().updateItemQuantity('product-1', 0);
      });

      const state = useCartStore.getState();
      expect(state.cart).toBeNull(); // Cart is null when empty
    });

    it('should debounce backend updates', async () => {
      act(() => {
        useCartStore.setState({ isAuthenticated: true });
      });

      (cartApi.updateItem as jest.Mock).mockResolvedValue(
        createMockApiResponse(createMockCart())
      );

      // Rapid updates
      act(() => {
        useCartStore.getState().updateItemQuantity('product-1', 3, 'test-token');
        useCartStore.getState().updateItemQuantity('product-1', 4, 'test-token');
        useCartStore.getState().updateItemQuantity('product-1', 5, 'test-token');
      });

      // API should not be called immediately due to debounce
      expect(cartApi.updateItem).not.toHaveBeenCalled();

      // Fast-forward timers to trigger debounced call
      await act(async () => {
        await jest.advanceTimersByTimeAsync(350); // DEBOUNCE_DELAY is 300ms
      });

      // Should only call API once with the last value
      expect(cartApi.updateItem).toHaveBeenCalledTimes(1);
      expect(cartApi.updateItem).toHaveBeenCalledWith('product-1', 5, 'test-token');
    });
  });

  describe('removeItem', () => {
    beforeEach(() => {
      const initialCart = createMockCart({
        items: [
          createMockCartItem({ productId: 'product-1' }),
          createMockCartItem({ productId: 'product-2', price: 50000 }),
        ],
      });
      act(() => {
        useCartStore.getState().setCart(initialCart);
      });
    });

    it('should remove item from cart', () => {
      act(() => {
        useCartStore.getState().removeItem('product-1');
      });

      const state = useCartStore.getState();
      expect(state.cart?.items).toHaveLength(1);
      expect(state.cart?.items[0].productId).toBe('product-2');
    });

    it('should set cart to null when removing last item', () => {
      act(() => {
        useCartStore.getState().removeItem('product-1');
      });
      act(() => {
        useCartStore.getState().removeItem('product-2');
      });

      expect(useCartStore.getState().cart).toBeNull();
    });

    it('should sync removal with backend when authenticated', async () => {
      act(() => {
        useCartStore.setState({ isAuthenticated: true });
      });

      const updatedCart = createMockCart({
        items: [createMockCartItem({ productId: 'product-2' })],
      });

      (cartApi.removeItem as jest.Mock).mockResolvedValueOnce(
        createMockApiResponse(updatedCart)
      );

      await act(async () => {
        await useCartStore.getState().removeItem('product-1', 'test-token');
      });

      expect(cartApi.removeItem).toHaveBeenCalledWith('product-1', 'test-token');
    });
  });

  describe('clearCart', () => {
    beforeEach(() => {
      const initialCart = createMockCart({
        items: [
          createMockCartItem({ productId: 'product-1' }),
          createMockCartItem({ productId: 'product-2' }),
        ],
      });
      act(() => {
        useCartStore.getState().setCart(initialCart);
      });
    });

    it('should clear cart locally', () => {
      act(() => {
        useCartStore.getState().clearCart();
      });

      expect(useCartStore.getState().cart).toBeNull();
    });

    it('should sync clear with backend when authenticated', async () => {
      act(() => {
        useCartStore.setState({ isAuthenticated: true });
      });

      (cartApi.clear as jest.Mock).mockResolvedValueOnce(
        createMockApiResponse(undefined)
      );

      await act(async () => {
        await useCartStore.getState().clearCart('test-token');
      });

      expect(cartApi.clear).toHaveBeenCalledWith('test-token');
    });
  });

  describe('fetchCart', () => {
    it('should fetch cart from backend', async () => {
      const mockCart = createMockCart();
      (cartApi.get as jest.Mock).mockResolvedValueOnce(
        createMockApiResponse(mockCart)
      );

      await act(async () => {
        await useCartStore.getState().fetchCart('test-token');
      });

      const state = useCartStore.getState();
      expect(state.cart).toEqual(mockCart);
      expect(state.isLoading).toBe(false);
    });

    it('should handle fetch error gracefully', async () => {
      (cartApi.get as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      await act(async () => {
        await useCartStore.getState().fetchCart('test-token');
      });

      const state = useCartStore.getState();
      expect(state.error).toBe('Failed to load cart');
      expect(state.isLoading).toBe(false);
    });

    it('should not set error for 404 (empty cart)', async () => {
      (cartApi.get as jest.Mock).mockRejectedValueOnce(new Error('404 Not Found'));

      await act(async () => {
        await useCartStore.getState().fetchCart('test-token');
      });

      const state = useCartStore.getState();
      expect(state.error).toBeNull();
    });

    it('should not fetch while syncing', async () => {
      act(() => {
        useCartStore.setState({ isSyncing: true });
      });

      await act(async () => {
        await useCartStore.getState().fetchCart('test-token');
      });

      expect(cartApi.get).not.toHaveBeenCalled();
    });
  });

  describe('syncCartOnLogin', () => {
    it('should merge local cart with server cart on login', async () => {
      // Local cart has item A
      const localItem = createMockCartItem({ productId: 'local-item' });
      act(() => {
        useCartStore.getState().setCart(createMockCart({ items: [localItem] }));
      });

      // Server cart has item B
      const serverItem = createMockCartItem({ productId: 'server-item' });
      const serverCart = createMockCart({ items: [serverItem] });

      (cartApi.get as jest.Mock)
        .mockResolvedValueOnce(createMockApiResponse(serverCart)) // First fetch
        .mockResolvedValueOnce(createMockApiResponse(createMockCart({ // After sync
          items: [localItem, serverItem],
        })));

      (cartApi.addItem as jest.Mock).mockResolvedValueOnce(
        createMockApiResponse(createMockCart({ items: [localItem, serverItem] }))
      );

      await act(async () => {
        await useCartStore.getState().syncCartOnLogin('test-token');
      });

      // Should have synced local item to server
      expect(cartApi.addItem).toHaveBeenCalledWith(
        { productId: 'local-item', quantity: localItem.quantity },
        'test-token'
      );
    });

    it('should prevent multiple concurrent syncs', async () => {
      const mockCart = createMockCart();
      (cartApi.get as jest.Mock).mockResolvedValue(createMockApiResponse(mockCart));

      await act(async () => {
        // Start first sync
        const sync1 = useCartStore.getState().syncCartOnLogin('test-token');

        // Try to start second sync while first is running
        const sync2 = useCartStore.getState().syncCartOnLogin('test-token');

        await Promise.all([sync1, sync2]);
      });

      // Should call API twice from the first sync (get server cart + refetch after sync)
      // Second sync should not run due to isSyncing guard
      expect(cartApi.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('Loading and Error States', () => {
    it('should set loading state during operations', async () => {
      (cartApi.get as jest.Mock).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(createMockApiResponse(createMockCart())), 100))
      );

      const fetchPromise = act(async () => {
        useCartStore.getState().fetchCart('test-token');
      });

      // Check loading state is true during fetch
      expect(useCartStore.getState().isLoading).toBe(true);

      // Wait for fetch to complete
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });
      await fetchPromise;

      expect(useCartStore.getState().isLoading).toBe(false);
    });

    it('should clear error when setting cart', () => {
      act(() => {
        useCartStore.setState({ error: 'Previous error' });
      });

      act(() => {
        useCartStore.getState().setCart(createMockCart());
      });

      expect(useCartStore.getState().error).toBeNull();
    });
  });

  describe('Pending Operations Tracking', () => {
    it('should track pending operations', async () => {
      act(() => {
        useCartStore.setState({ isAuthenticated: true });
      });

      (cartApi.addItem as jest.Mock).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(createMockApiResponse(createMockCart())), 100))
      );

      const item = createMockCartItem();

      act(() => {
        useCartStore.getState().addItem(item, 'test-token');
      });

      // Should have pending operation
      expect(useCartStore.getState().pendingOperations).toBe(1);

      // Complete the operation
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });

      expect(useCartStore.getState().pendingOperations).toBe(0);
    });
  });
});

describe('Cart Totals Calculation', () => {
  beforeEach(() => {
    const { setState } = useCartStore;
    setState({
      cart: null,
      isLoading: false,
      isSyncing: false,
      error: null,
      isAuthenticated: false,
      pendingOperations: 0,
    });
    jest.clearAllMocks();
  });

  it('should calculate correct totals with multiple items', () => {
    const items = [
      createMockCartItem({ productId: 'p1', price: 100000, quantity: 2 }), // 200,000
      createMockCartItem({ productId: 'p2', price: 50000, quantity: 3 }),  // 150,000
      createMockCartItem({ productId: 'p3', price: 75000, quantity: 1 }),  // 75,000
    ];

    act(() => {
      useCartStore.getState().setCart(createMockCart({ items }));
    });

    const cart = useCartStore.getState().cart;
    expect(cart?.totalItems).toBe(6); // 2 + 3 + 1
    expect(cart?.totalAmount).toBe(425000); // 200000 + 150000 + 75000
  });
});
