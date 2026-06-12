import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useShallow } from 'zustand/shallow';
import type { Cart, CartItem } from '@/types';
import { cartApi } from '@/lib/api/cart';
import {
  validateCart,
  mergeCartItems,
  CART_STORAGE_VERSION,
  migrateCartState,
  createSafeStorage,
  getAppSyncManager,
} from '@/lib/store';

/**
 * Conflict resolution strategies for cart sync
 */
export type ConflictStrategy = 'server-wins' | 'client-wins' | 'merge' | 'newest';

interface CartState {
  cart: Cart | null;
  isLoading: boolean;
  isSyncing: boolean;
  error: string | null;
  isAuthenticated: boolean;
  lastSyncTime: number | null;
  conflictStrategy: ConflictStrategy;
  // Track pending operations to prevent race conditions
  pendingOperations: number;

  // Actions
  setCart: (cart: Cart | null) => void;
  setAuthenticated: (isAuthenticated: boolean, token?: string) => void;
  fetchCart: (token: string) => Promise<void>;
  addItem: (item: CartItem, token?: string) => Promise<void>;
  updateItemQuantity: (productId: string, quantity: number, token?: string) => Promise<void>;
  removeItem: (productId: string, token?: string) => Promise<void>;
  clearCart: (token?: string) => Promise<void>;
  clearCartOnLogout: () => void;
  syncCartOnLogin: (token: string) => Promise<void>;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setConflictStrategy: (strategy: ConflictStrategy) => void;

  // Internal actions
  _validateAndSetCart: (cart: Cart | null) => void;
  _resolveConflict: (localCart: Cart | null, serverCart: Cart | null) => Cart | null;
  _notifyOtherTabs: () => void;
}

const calculateTotals = (items: CartItem[]) => {
  const totalItems = items.length; // distinct item count (Shopee/Tiki pattern)
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { totalItems, totalAmount };
};

// Debounce map for quantity updates to prevent rapid API calls
const updateDebounceMap = new Map<string, NodeJS.Timeout>();
const DEBOUNCE_DELAY = 300; // ms

/**
 * Cart Store with enhanced features:
 * - Data validation on load
 * - Conflict resolution
 * - Multi-tab sync
 * - Version migration
 */
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      cart: null,
      isLoading: false,
      isSyncing: false,
      error: null,
      isAuthenticated: false,
      pendingOperations: 0,
      lastSyncTime: null,
      conflictStrategy: 'merge' as ConflictStrategy,

      setConflictStrategy: (strategy) => set({ conflictStrategy: strategy }),

      _validateAndSetCart: (cart) => {
        if (!cart) {
          set({ cart: null, error: null });
          return;
        }

        const validation = validateCart(cart);
        if (validation.success) {
          set({ cart: validation.data, error: null });
        } else {
          console.warn('[Cart] Invalid cart data:', validation.errors);
          // Set to null if validation fails
          set({ cart: null, error: 'Cart data corrupted, please try again' });
        }
      },

      _resolveConflict: (localCart, serverCart) => {
        const { conflictStrategy } = get();

        // If one is null, use the other
        if (!localCart) return serverCart;
        if (!serverCart) return localCart;

        switch (conflictStrategy) {
          case 'server-wins':
            return serverCart;

          case 'client-wins':
            return localCart;

          case 'newest': {
            const localTime = new Date(localCart.updatedAt).getTime();
            const serverTime = new Date(serverCart.updatedAt).getTime();
            return localTime > serverTime ? localCart : serverCart;
          }

          case 'merge':
          default: {
            // Merge items from both carts
            const mergedItems = mergeCartItems(localCart.items, serverCart.items);
            return {
              ...serverCart,
              items: mergedItems,
              ...calculateTotals(mergedItems),
              updatedAt: new Date().toISOString(),
            };
          }
        }
      },

      _notifyOtherTabs: () => {
        const { cart } = get();
        try {
          const syncManager = getAppSyncManager();
          syncManager?.notifyCartUpdate(cart);
        } catch {
          // Ignore sync errors
        }
      },

      setCart: (cart) => {
        get()._validateAndSetCart(cart);
        get()._notifyOtherTabs();
      },

      setAuthenticated: (isAuthenticated, token) => {
        const wasAuthenticated = get().isAuthenticated;
        set({ isAuthenticated });

        if (isAuthenticated && token) {
          // User just logged in - sync the cart
          get().syncCartOnLogin(token);
        } else if (wasAuthenticated && !isAuthenticated) {
          // User just logged out - clear local cart for security
          // Server cart is preserved for next login
          get().clearCartOnLogout();
        }
      },

      fetchCart: async (token: string) => {
        // Don't fetch if syncing
        if (get().isSyncing) return;

        set({ isLoading: true, error: null });
        try {
          const response = await cartApi.get(token);
          if (response.data) {
            get()._validateAndSetCart(response.data);
            set({ lastSyncTime: Date.now() });
          }
        } catch (err) {
          console.error('Failed to fetch cart:', err);
          // Don't set error for 404 (empty cart)
          if (err instanceof Error && !err.message.includes('404')) {
            set({ error: 'Failed to load cart' });
          }
        } finally {
          set({ isLoading: false });
        }
      },

      syncCartOnLogin: async (token: string) => {
        const { cart: localCart, isSyncing, pendingOperations, _resolveConflict, _validateAndSetCart } = get();

        // Prevent multiple syncs and wait for pending operations
        if (isSyncing) return;
        if (pendingOperations > 0) {
          // Wait for pending operations then retry
          setTimeout(() => get().syncCartOnLogin(token), 100);
          return;
        }

        set({ isSyncing: true, error: null });

        try {
          // First, fetch the server cart
          let serverCart: Cart | null = null;
          try {
            const response = await cartApi.get(token);
            serverCart = response.data || null;
          } catch {
            // No server cart exists, that's ok
          }

          // Resolve conflict between local and server cart
          const resolvedCart = _resolveConflict(localCart, serverCart);

          if (resolvedCart && resolvedCart.items.length > 0) {
            // If we have local items not on server, sync them
            const serverItemIds = new Set(serverCart?.items.map((i) => i.productId) || []);
            const itemsToSync = resolvedCart.items.filter(
              (item) => !serverItemIds.has(item.productId)
            );

            // Sync items in parallel for better performance
            if (itemsToSync.length > 0) {
              const syncPromises = itemsToSync.map((item) =>
                cartApi
                  .addItem({ productId: item.productId, quantity: item.quantity }, token)
                  .catch((err) => {
                    console.error(`Failed to sync item ${item.productId}:`, err);
                    return null;
                  })
              );

              await Promise.all(syncPromises);
            }

            // Fetch the updated cart from server (single source of truth)
            try {
              const response = await cartApi.get(token);
              _validateAndSetCart(response.data || resolvedCart);
            } catch {
              // Use resolved cart if refetch fails
              _validateAndSetCart(resolvedCart);
            }
          } else if (serverCart) {
            _validateAndSetCart(serverCart);
          }

          set({ lastSyncTime: Date.now() });
          get()._notifyOtherTabs();
        } catch (err) {
          console.error('Failed to sync cart:', err);
          set({ error: 'Failed to sync cart' });
        } finally {
          set({ isSyncing: false });
        }
      },

      addItem: async (item, token) => {
        const { cart, isAuthenticated, isSyncing, _validateAndSetCart } = get();

        // Wait for sync to complete before adding
        if (isSyncing) {
          setTimeout(() => get().addItem(item, token), 100);
          return;
        }

        // Save previous state for rollback
        const previousCart = cart;

        // Optimistic update for UI
        const updateLocalCart = () => {
          if (!cart) {
            const newCart: Cart = {
              userId: '',
              items: [item],
              ...calculateTotals([item]),
              updatedAt: new Date().toISOString(),
            };
            _validateAndSetCart(newCart);
            return;
          }

          const existingItemIndex = cart.items.findIndex(
            (i) => i.productId === item.productId
          );

          let newItems: CartItem[];
          if (existingItemIndex >= 0) {
            newItems = cart.items.map((i, index) =>
              index === existingItemIndex
                ? { ...i, quantity: i.quantity + item.quantity }
                : i
            );
          } else {
            newItems = [...cart.items, item];
          }

          _validateAndSetCart({
            ...cart,
            items: newItems,
            ...calculateTotals(newItems),
            updatedAt: new Date().toISOString(),
          });
        };

        updateLocalCart();
        get()._notifyOtherTabs();

        // If authenticated, sync with backend
        if (isAuthenticated && token) {
          set((state) => ({ pendingOperations: state.pendingOperations + 1 }));

          try {
            const response = await cartApi.addItem(
              { productId: item.productId, quantity: item.quantity },
              token
            );
            if (response.data) {
              _validateAndSetCart(response.data);
              set({ lastSyncTime: Date.now() });
            }
          } catch (err) {
            console.error('Failed to add item to cart:', err);
            // Local-First: Keep optimistic update, don't rollback
            // User can still use the app offline, sync will happen on next successful API call
            set({ error: 'Không thể đồng bộ giỏ hàng. Dữ liệu đã được lưu cục bộ.' });
          } finally {
            set((state) => ({
              pendingOperations: Math.max(0, state.pendingOperations - 1),
            }));
          }
        }
      },

      updateItemQuantity: async (productId, quantity, token) => {
        const { cart, isAuthenticated, isSyncing, _validateAndSetCart } = get();
        if (!cart) return;

        if (quantity <= 0) {
          await get().removeItem(productId, token);
          return;
        }

        // Wait for sync to complete
        if (isSyncing) {
          setTimeout(() => get().updateItemQuantity(productId, quantity, token), 100);
          return;
        }

        // Save previous state for rollback
        const previousCart = cart;

        // Optimistic update
        const newItems = cart.items.map((item) =>
          item.productId === productId ? { ...item, quantity } : item
        );

        _validateAndSetCart({
          ...cart,
          items: newItems,
          ...calculateTotals(newItems),
          updatedAt: new Date().toISOString(),
        });
        get()._notifyOtherTabs();

        // If authenticated, sync with backend (debounced)
        if (isAuthenticated && token) {
          // Clear previous debounce for this product
          const existingTimeout = updateDebounceMap.get(productId);
          if (existingTimeout) {
            clearTimeout(existingTimeout);
          }

          // Set new debounced update
          const timeout = setTimeout(async () => {
            updateDebounceMap.delete(productId);
            set((state) => ({ pendingOperations: state.pendingOperations + 1 }));

            try {
              const response = await cartApi.updateItem(productId, quantity, token);
              if (response.data) {
                _validateAndSetCart(response.data);
                set({ lastSyncTime: Date.now() });
              }
            } catch (err) {
              console.error('Failed to update cart item:', err);
              // Local-First: Keep optimistic update, don't rollback
              set({ error: 'Không thể đồng bộ giỏ hàng. Dữ liệu đã được lưu cục bộ.' });
            } finally {
              set((state) => ({
                pendingOperations: Math.max(0, state.pendingOperations - 1),
              }));
            }
          }, DEBOUNCE_DELAY);

          updateDebounceMap.set(productId, timeout);
        }
      },

      removeItem: async (productId, token) => {
        const { cart, isAuthenticated, isSyncing, _validateAndSetCart } = get();
        if (!cart) return;

        // Wait for sync to complete
        if (isSyncing) {
          setTimeout(() => get().removeItem(productId, token), 100);
          return;
        }

        // Cancel any pending debounced update for this item
        const existingTimeout = updateDebounceMap.get(productId);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
          updateDebounceMap.delete(productId);
        }

        // Save previous state for rollback
        const previousCart = cart;

        // Optimistic update
        const newItems = cart.items.filter((item) => item.productId !== productId);

        if (newItems.length === 0) {
          _validateAndSetCart(null);
        } else {
          _validateAndSetCart({
            ...cart,
            items: newItems,
            ...calculateTotals(newItems),
            updatedAt: new Date().toISOString(),
          });
        }
        get()._notifyOtherTabs();

        // If authenticated, sync with backend
        if (isAuthenticated && token) {
          set((state) => ({ pendingOperations: state.pendingOperations + 1 }));

          try {
            const response = await cartApi.removeItem(productId, token);
            // Handle response - might be null if cart is empty
            if (response.data) {
              _validateAndSetCart(response.data);
            }
            set({ lastSyncTime: Date.now() });
          } catch (err) {
            console.error('Failed to remove cart item:', err);
            // Local-First: Keep optimistic update, don't rollback
            set({ error: 'Không thể đồng bộ giỏ hàng. Dữ liệu đã được lưu cục bộ.' });
          } finally {
            set((state) => ({
              pendingOperations: Math.max(0, state.pendingOperations - 1),
            }));
          }
        }
      },

      clearCart: async (token) => {
        const { isAuthenticated, isSyncing, cart: previousCart, _validateAndSetCart } = get();

        // Wait for sync and pending operations
        if (isSyncing || get().pendingOperations > 0) {
          setTimeout(() => get().clearCart(token), 100);
          return;
        }

        // Clear all debounced updates
        updateDebounceMap.forEach((timeout) => clearTimeout(timeout));
        updateDebounceMap.clear();

        // Clear local state
        _validateAndSetCart(null);
        get()._notifyOtherTabs();

        // If authenticated, clear on backend
        if (isAuthenticated && token) {
          set((state) => ({ pendingOperations: state.pendingOperations + 1 }));

          try {
            await cartApi.clear(token);
            set({ lastSyncTime: Date.now() });
          } catch (err) {
            console.error('Failed to clear cart:', err);
            // Local-First: Keep local state cleared, don't rollback
            set({ error: 'Không thể đồng bộ giỏ hàng. Dữ liệu đã được lưu cục bộ.' });
          } finally {
            set((state) => ({
              pendingOperations: Math.max(0, state.pendingOperations - 1),
            }));
          }
        }
      },

      /**
       * Clear cart on logout - only clears local state, does NOT call backend API.
       * Server cart is preserved for next login (standard e-commerce behavior).
       * This prevents security issue on shared devices where next user sees previous cart.
       */
      clearCartOnLogout: () => {
        // Clear all debounced updates
        updateDebounceMap.forEach((timeout) => clearTimeout(timeout));
        updateDebounceMap.clear();

        // Clear local state
        set({
          cart: null,
          isAuthenticated: false,
          lastSyncTime: null,
          error: null,
          pendingOperations: 0,
        });

        // Notify other tabs to also clear their cart
        get()._notifyOtherTabs();

        console.log('[Cart] Cleared local cart on logout');
      },

      setLoading: (isLoading) => set({ isLoading }),

      setError: (error) => set({ error }),
    }),
    {
      name: 'cart-storage',
      version: CART_STORAGE_VERSION,
      storage: createJSONStorage(() => createSafeStorage()),
      partialize: (state) => ({
        cart: state.cart,
        lastSyncTime: state.lastSyncTime,
        conflictStrategy: state.conflictStrategy,
      }),
      migrate: (persistedState, version) => {
        return migrateCartState(persistedState, version, CART_STORAGE_VERSION);
      },
      onRehydrateStorage: () => (state) => {
        // Validate cart data after rehydration
        if (state?.cart) {
          const validation = validateCart(state.cart);
          if (!validation.success) {
            console.warn('[Cart] Rehydrated cart invalid, clearing:', validation.errors);
            state.cart = null;
          } else {
            state.cart = validation.data;
          }
        }
      },
    }
  )
);

// ============================================
// SELECTORS - Optimized for performance
// Use these to avoid unnecessary re-renders
// ============================================

/**
 * Select only cart items (use for rendering cart list)
 */
export const useCartItems = () => useCartStore((state) => state.cart?.items ?? []);

/**
 * Select cart total amount
 */
export const useCartTotal = () => useCartStore((state) => state.cart?.totalAmount ?? 0);

/**
 * Select cart item count
 */
export const useCartItemCount = () => useCartStore((state) => state.cart?.totalItems ?? 0);

/**
 * Select loading states
 */
export const useCartLoadingState = () =>
  useCartStore(
    useShallow((state) => ({
      isLoading: state.isLoading,
      isSyncing: state.isSyncing,
      pendingOperations: state.pendingOperations,
    }))
  );

/**
 * Select error state
 */
export const useCartError = () => useCartStore((state) => state.error);

/**
 * Select cart actions only (stable reference)
 */
export const useCartActions = () =>
  useCartStore(
    useShallow((state) => ({
      addItem: state.addItem,
      removeItem: state.removeItem,
      updateItemQuantity: state.updateItemQuantity,
      clearCart: state.clearCart,
      fetchCart: state.fetchCart,
      setAuthenticated: state.setAuthenticated,
      setError: state.setError,
    }))
  );

/**
 * Check if a specific product is in cart
 */
export const useIsProductInCart = (productId: string) =>
  useCartStore((state) => state.cart?.items.some((item) => item.productId === productId) ?? false);

/**
 * Get quantity of a specific product in cart
 */
export const useProductQuantityInCart = (productId: string) =>
  useCartStore(
    (state) => state.cart?.items.find((item) => item.productId === productId)?.quantity ?? 0
  );

/**
 * Select sync status
 */
export const useCartSyncStatus = () =>
  useCartStore(
    useShallow((state) => ({
      lastSyncTime: state.lastSyncTime,
      isSyncing: state.isSyncing,
      isAuthenticated: state.isAuthenticated,
    }))
  );
