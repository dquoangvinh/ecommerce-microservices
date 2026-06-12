/**
 * Concurrency tests for cart-store.ts
 *
 * Phase 8 of CHECKOUT_TESTING_ROADMAP.md
 *
 * Tests:
 * - Multiple addItem calls in quick succession
 * - addItem while fetchCart in progress
 * - updateQuantity debouncing
 * - pendingOperations tracking
 * - isSyncing race prevention
 */

import { act } from '@testing-library/react';
import { useCartStore } from '@/stores/cart-store';
import { cartApi } from '@/lib/api/cart';
import { createMockCart, createMockCartItem } from '../utils/mock-data';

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

// Use fake timers for debounce testing
jest.useFakeTimers();

const mockedCartApi = cartApi as jest.Mocked<typeof cartApi>;

describe('Cart Store Concurrency Tests', () => {
  beforeEach(() => {
    // Reset store state
    const { setState } = useCartStore;
    setState({
      cart: null,
      isLoading: false,
      isSyncing: false,
      error: null,
      isAuthenticated: false,
      pendingOperations: 0,
      lastSyncTime: null,
      conflictStrategy: 'merge',
    });

    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('Multiple addItem calls in quick succession (Guest User)', () => {
    it('should apply optimistic updates immediately', () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: false }); // Guest user - no API call

      const item1 = createMockCartItem({ productId: 'product-1', quantity: 1 });
      const item2 = createMockCartItem({ productId: 'product-2', quantity: 2 });

      // Add first item
      act(() => {
        getState().addItem(item1);
      });

      expect(getState().cart?.items).toHaveLength(1);
      expect(getState().cart?.items[0].productId).toBe('product-1');

      // Add second item immediately
      act(() => {
        getState().addItem(item2);
      });

      expect(getState().cart?.items).toHaveLength(2);
      expect(getState().cart?.totalItems).toBe(3); // 1 + 2
    });

    it('should handle rapid addItem for same product by incrementing quantity', () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: false }); // Guest user

      const item = createMockCartItem({ productId: 'product-1', quantity: 1 });

      // Add same item 5 times rapidly
      act(() => {
        for (let i = 0; i < 5; i++) {
          getState().addItem(item);
        }
      });

      // Should have 1 item with quantity 5
      expect(getState().cart?.items).toHaveLength(1);
      expect(getState().cart?.items[0].quantity).toBe(5);
    });

    it('should handle 10 different products added rapidly', () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: false });

      act(() => {
        for (let i = 0; i < 10; i++) {
          const item = createMockCartItem({
            productId: `product-${i}`,
            productName: `Product ${i}`,
            quantity: 1,
          });
          getState().addItem(item);
        }
      });

      expect(getState().cart?.items).toHaveLength(10);
      expect(getState().cart?.totalItems).toBe(10);
    });
  });

  describe('addItem while fetchCart/sync in progress', () => {
    it('should defer addItem when isSyncing is true', () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: true, isSyncing: true });

      const item = createMockCartItem({ productId: 'product-1' });

      // Try to add item while syncing - should be deferred
      act(() => {
        getState().addItem(item, 'test-token');
      });

      // Item should not be added yet (waiting for sync)
      expect(getState().cart).toBeNull();
    });

    it('should add item after sync completes', async () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: true, isSyncing: true });

      const item = createMockCartItem({ productId: 'product-1' });

      // Mock API for when it eventually gets called
      mockedCartApi.addItem.mockResolvedValue({
        data: createMockCart({ items: [item] }),
      });

      // Try to add item while syncing
      act(() => {
        getState().addItem(item, 'test-token');
      });

      // Complete the sync
      act(() => {
        setState({ isSyncing: false });
      });

      // Advance timers to trigger retry (100ms delay in cart-store)
      await act(async () => {
        jest.advanceTimersByTime(150);
        await Promise.resolve();
      });

      // Now item should be in cart (optimistic update)
      expect(getState().cart?.items).toHaveLength(1);
    });
  });

  describe('updateQuantity debouncing', () => {
    it('should debounce multiple quantity updates', async () => {
      const { setState, getState } = useCartStore;
      const existingItem = createMockCartItem({ productId: 'product-1', quantity: 1 });
      setState({
        isAuthenticated: true,
        cart: createMockCart({ items: [existingItem] }),
      });

      mockedCartApi.updateItem.mockResolvedValue({
        data: createMockCart({ items: [{ ...existingItem, quantity: 5 }] }),
      });

      // Rapid quantity updates: 2, 3, 4, 5
      act(() => {
        getState().updateItemQuantity('product-1', 2, 'test-token');
        getState().updateItemQuantity('product-1', 3, 'test-token');
        getState().updateItemQuantity('product-1', 4, 'test-token');
        getState().updateItemQuantity('product-1', 5, 'test-token');
      });

      // Optimistic update should show latest value
      expect(getState().cart?.items[0].quantity).toBe(5);

      // API should not be called yet (debounced)
      expect(mockedCartApi.updateItem).not.toHaveBeenCalled();

      // Advance timers past debounce delay (300ms)
      await act(async () => {
        jest.advanceTimersByTime(350);
        await Promise.resolve();
      });

      // Only one API call should be made with final value
      expect(mockedCartApi.updateItem).toHaveBeenCalledTimes(1);
      expect(mockedCartApi.updateItem).toHaveBeenCalledWith('product-1', 5, 'test-token');
    });

    it('should cancel debounced update when item is removed', async () => {
      const { setState, getState } = useCartStore;
      const existingItem = createMockCartItem({ productId: 'product-1', quantity: 1 });
      setState({
        isAuthenticated: true,
        cart: createMockCart({ items: [existingItem] }),
      });

      mockedCartApi.removeItem.mockResolvedValue({
        data: createMockCart({ items: [] }),
      });

      // Start quantity update (debounced)
      act(() => {
        getState().updateItemQuantity('product-1', 5, 'test-token');
      });

      // Before debounce completes, remove the item
      await act(async () => {
        await getState().removeItem('product-1', 'test-token');
      });

      // Advance timers past debounce delay
      await act(async () => {
        jest.advanceTimersByTime(350);
        await Promise.resolve();
      });

      // Update should NOT be called (cancelled by remove)
      expect(mockedCartApi.updateItem).not.toHaveBeenCalled();
      // Remove should be called
      expect(mockedCartApi.removeItem).toHaveBeenCalledTimes(1);
    });

    it('should handle rapid increment/decrement correctly', () => {
      const { setState, getState } = useCartStore;
      const existingItem = createMockCartItem({ productId: 'product-1', quantity: 5 });
      setState({
        isAuthenticated: false, // Guest - no API
        cart: createMockCart({ items: [existingItem] }),
      });

      // Rapid +1, +1, -1, +1 (net: +2)
      act(() => {
        getState().updateItemQuantity('product-1', 6);
        getState().updateItemQuantity('product-1', 7);
        getState().updateItemQuantity('product-1', 6);
        getState().updateItemQuantity('product-1', 7);
      });

      expect(getState().cart?.items[0].quantity).toBe(7);
    });
  });

  describe('pendingOperations tracking', () => {
    it('should track pending operations for authenticated users', async () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: true });

      const item = createMockCartItem({ productId: 'product-1' });

      // Create a promise we can control
      let resolveApi: (value: unknown) => void;
      mockedCartApi.addItem.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveApi = resolve;
          })
      );

      // Initial state
      expect(getState().pendingOperations).toBe(0);

      // Start operation
      act(() => {
        getState().addItem(item, 'test-token');
      });

      expect(getState().pendingOperations).toBe(1);

      // Resolve operation
      await act(async () => {
        resolveApi!({ data: createMockCart({ items: [item] }) });
        await Promise.resolve();
      });

      expect(getState().pendingOperations).toBe(0);
    });

    it('should decrement pendingOperations even on API error', async () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: true });

      const item = createMockCartItem({ productId: 'product-1' });

      // Mock API to reject
      mockedCartApi.addItem.mockRejectedValue(new Error('Network error'));

      // Start operation
      await act(async () => {
        await getState().addItem(item, 'test-token');
      });

      // pendingOperations should be 0 even after error
      expect(getState().pendingOperations).toBe(0);
      // Error should be set (Local-First keeps optimistic update)
      expect(getState().error).not.toBeNull();
    });

    it('should not have pendingOperations for guest users', () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: false }); // Guest

      const item = createMockCartItem({ productId: 'product-1' });

      act(() => {
        getState().addItem(item);
      });

      // No API call = no pending
      expect(getState().pendingOperations).toBe(0);
      expect(mockedCartApi.addItem).not.toHaveBeenCalled();
    });
  });

  describe('isSyncing protection', () => {
    it('should prevent fetchCart while already syncing', async () => {
      const { setState, getState } = useCartStore;
      setState({ isSyncing: true });

      mockedCartApi.get.mockResolvedValue({
        data: createMockCart(),
      });

      // Try to fetch while syncing
      await act(async () => {
        await getState().fetchCart('test-token');
      });

      // API should not be called
      expect(mockedCartApi.get).not.toHaveBeenCalled();
    });

    it('should prevent multiple concurrent syncs', async () => {
      const { setState, getState } = useCartStore;
      // Simulate a sync already in progress
      setState({ isAuthenticated: true, isSyncing: true });

      mockedCartApi.get.mockResolvedValue({
        data: createMockCart(),
      });

      // Try to start another sync while one is already in progress
      await act(async () => {
        await getState().syncCartOnLogin('test-token');
      });

      // API should not be called because isSyncing was already true
      expect(mockedCartApi.get).not.toHaveBeenCalled();
    });

    it('should clear isSyncing after sync completes', async () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: true, isSyncing: false });

      mockedCartApi.get.mockResolvedValue({
        data: createMockCart(),
      });

      // Start sync
      await act(async () => {
        await getState().syncCartOnLogin('test-token');
      });

      expect(getState().isSyncing).toBe(false);
    });
  });

  describe('clearCart with pending operations', () => {
    it('should defer clearCart while operations are pending', () => {
      const { setState, getState } = useCartStore;
      const existingItem = createMockCartItem({ productId: 'product-1' });
      setState({
        isAuthenticated: true,
        cart: createMockCart({ items: [existingItem] }),
        pendingOperations: 1, // Simulate pending operation
      });

      // Try to clear cart while operations pending
      act(() => {
        getState().clearCart('test-token');
      });

      // clearCart should wait (not immediately clear)
      expect(getState().cart).not.toBeNull();
    });

    it('should clear cart after pending operations complete', async () => {
      const { setState, getState } = useCartStore;
      const existingItem = createMockCartItem({ productId: 'product-1' });
      setState({
        isAuthenticated: true,
        cart: createMockCart({ items: [existingItem] }),
        pendingOperations: 1,
      });

      mockedCartApi.clear.mockResolvedValue(undefined);

      // Try to clear cart while operations pending
      act(() => {
        getState().clearCart('test-token');
      });

      // Complete pending operation
      act(() => {
        setState({ pendingOperations: 0 });
      });

      // Advance timers to trigger retry
      await act(async () => {
        jest.advanceTimersByTime(150);
        await Promise.resolve();
      });

      // Now cart should be cleared
      expect(getState().cart).toBeNull();
    });
  });

  describe('Concurrent operations edge cases', () => {
    it('should handle removeItem followed by addItem for same product', () => {
      const { setState, getState } = useCartStore;
      const item = createMockCartItem({ productId: 'product-1', quantity: 3 });
      setState({
        isAuthenticated: false,
        cart: createMockCart({ items: [item] }),
      });

      act(() => {
        // Remove then add back
        getState().removeItem('product-1');
        const newItem = createMockCartItem({ productId: 'product-1', quantity: 1 });
        getState().addItem(newItem);
      });

      // Should have 1 item with quantity 1
      expect(getState().cart?.items).toHaveLength(1);
      expect(getState().cart?.items[0].quantity).toBe(1);
    });

    it('should handle updateQuantity to 0 (should remove item)', () => {
      const { setState, getState } = useCartStore;
      const item = createMockCartItem({ productId: 'product-1', quantity: 3 });
      setState({
        isAuthenticated: false,
        cart: createMockCart({ items: [item] }),
      });

      act(() => {
        getState().updateItemQuantity('product-1', 0);
      });

      // Item should be removed
      expect(getState().cart).toBeNull();
    });

    it('should handle multiple items with mixed operations', () => {
      const { setState, getState } = useCartStore;
      setState({ isAuthenticated: false });

      act(() => {
        // Add item A
        getState().addItem(createMockCartItem({ productId: 'A', quantity: 2 }));
        // Add item B
        getState().addItem(createMockCartItem({ productId: 'B', quantity: 3 }));
        // Update A quantity
        getState().updateItemQuantity('A', 5);
        // Add item C
        getState().addItem(createMockCartItem({ productId: 'C', quantity: 1 }));
        // Remove B
        getState().removeItem('B');
      });

      // Should have A (qty 5) and C (qty 1)
      expect(getState().cart?.items).toHaveLength(2);
      const itemA = getState().cart?.items.find((i) => i.productId === 'A');
      const itemC = getState().cart?.items.find((i) => i.productId === 'C');
      expect(itemA?.quantity).toBe(5);
      expect(itemC?.quantity).toBe(1);
      expect(getState().cart?.totalItems).toBe(6);
    });
  });
});
