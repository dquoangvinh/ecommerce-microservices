'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useCartStore } from '@/stores/cart-store';
import { cartApi } from '@/lib/api/cart';
import type { Cart, CartItem } from '@/types';

/**
 * Query keys for cart
 */
export const cartKeys = {
  all: ['cart'] as const,
  detail: () => [...cartKeys.all, 'detail'] as const,
};

/**
 * Calculate cart totals from items
 */
function calculateCartTotals(items: CartItem[]): { totalItems: number; totalAmount: number } {
  const totalItems = items.length; // distinct item count (Shopee/Tiki pattern)
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { totalItems, totalAmount };
}

/**
 * Custom hook for cart operations with TanStack Query.
 *
 * Features:
 * - Optimistic updates with automatic rollback on error
 * - Server-client sync on login
 * - Proper error handling with user feedback
 *
 * @see https://tanstack.com/query/v5/docs/react/guides/optimistic-updates
 */
export function useCart() {
  const { data: session, status } = useSession();
  const queryClient = useQueryClient();
  const token = session?.accessToken;
  const isAuthenticated = status === 'authenticated' && !!token;

  // Zustand store for local state (used as cache layer)
  const {
    cart,
    setCart,
    clearCartOnLogout,
    setError,
    error,
  } = useCartStore();

  // Track auth state changes
  const prevAuthRef = useRef(false);
  const hasCleared = useRef(false);

  // Debounce timers for quantity updates (Shopee pattern: instant UI, debounced API)
  const updateDebounceRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Silent flag: suppress clearCart toast during checkout (internal action, not user-initiated)
  const silentClearRef = useRef(false);

  // ============================================
  // FETCH CART QUERY
  // ============================================
  const {
    data: serverCart,
    isLoading: isFetching,
    refetch: refetchCart,
  } = useQuery({
    queryKey: cartKeys.detail(),
    queryFn: async () => {
      if (!token) return null;
      const response = await cartApi.get(token);
      return response.data || null;
    },
    enabled: isAuthenticated,
    staleTime: 0, // Cart is always fresh
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
  });

  // Sync server cart to local store
  useEffect(() => {
    if (serverCart) {
      setCart(serverCart);
    }
  }, [serverCart, setCart]);

  // ============================================
  // ADD ITEM MUTATION (with rollback)
  // ============================================
  const addItemMutation = useMutation({
    mutationFn: async (item: CartItem) => {
      if (!token) throw new Error('Vui lòng đăng nhập để thêm vào giỏ hàng');
      const response = await cartApi.addItem(
        { productId: item.productId, quantity: item.quantity },
        token
      );
      return response.data;
    },
    onMutate: async (newItem) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: cartKeys.detail() });

      // Snapshot the previous cart for rollback
      const previousCart = cart;

      // Optimistic update
      if (cart) {
        const existingIndex = cart.items.findIndex(i => i.productId === newItem.productId);
        let newItems: CartItem[];

        if (existingIndex >= 0) {
          newItems = cart.items.map((item, idx) =>
            idx === existingIndex
              ? { ...item, quantity: item.quantity + newItem.quantity }
              : item
          );
        } else {
          newItems = [...cart.items, newItem];
        }

        const totals = calculateCartTotals(newItems);
        setCart({
          ...cart,
          items: newItems,
          ...totals,
          updatedAt: new Date().toISOString(),
        });
      } else {
        const totals = calculateCartTotals([newItem]);
        setCart({
          userId: session?.user?.id || '',
          items: [newItem],
          ...totals,
          updatedAt: new Date().toISOString(),
        });
      }

      return { previousCart };
    },
    onError: (err, _item, context) => {
      // ROLLBACK on error
      if (context?.previousCart !== undefined) {
        setCart(context.previousCart);
      }

      const errorMessage = err instanceof Error ? err.message : 'Không thể thêm vào giỏ hàng';
      toast.error('Lỗi thêm sản phẩm', {
        description: errorMessage,
      });
      setError(errorMessage);
    },
    onSuccess: (data) => {
      // Update with server response (source of truth)
      if (data) {
        setCart(data);
      }
    },
    onSettled: () => {
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: cartKeys.detail() });
    },
  });

  // ============================================
  // UPDATE QUANTITY MUTATION (with rollback)
  // ============================================
  const updateQuantityMutation = useMutation({
    mutationFn: async ({ productId, quantity }: { productId: string; quantity: number }) => {
      if (!token) throw new Error('Vui lòng đăng nhập');
      const response = await cartApi.updateItem(productId, quantity, token);
      return response.data;
    },
    onMutate: async ({ productId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: cartKeys.detail() });

      const previousCart = cart;

      if (cart) {
        const newItems = cart.items.map(item =>
          item.productId === productId ? { ...item, quantity } : item
        );
        const totals = calculateCartTotals(newItems);

        setCart({
          ...cart,
          items: newItems,
          ...totals,
          updatedAt: new Date().toISOString(),
        });
      }

      return { previousCart };
    },
    onError: (err, _variables, context) => {
      // ROLLBACK
      if (context?.previousCart) {
        setCart(context.previousCart);
      }

      const errorMessage = err instanceof Error ? err.message : 'Không thể cập nhật số lượng';
      toast.error('Lỗi cập nhật giỏ hàng', {
        description: errorMessage,
      });
      setError(errorMessage);
    },
    onSuccess: (data) => {
      if (data) {
        setCart(data);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: cartKeys.detail() });
    },
  });

  // ============================================
  // REMOVE ITEM MUTATION (with rollback)
  // ============================================
  const removeItemMutation = useMutation({
    mutationFn: async (productId: string) => {
      if (!token) throw new Error('Vui lòng đăng nhập');
      const response = await cartApi.removeItem(productId, token);
      return response.data;
    },
    onMutate: async (productId) => {
      await queryClient.cancelQueries({ queryKey: cartKeys.detail() });

      const previousCart = cart;

      if (cart) {
        const newItems = cart.items.filter(item => item.productId !== productId);

        if (newItems.length === 0) {
          setCart(null);
        } else {
          const totals = calculateCartTotals(newItems);
          setCart({
            ...cart,
            items: newItems,
            ...totals,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      return { previousCart };
    },
    onError: (err, _productId, context) => {
      // ROLLBACK
      if (context?.previousCart) {
        setCart(context.previousCart);
      }

      const errorMessage = err instanceof Error ? err.message : 'Không thể xóa sản phẩm';
      toast.error('Lỗi xóa sản phẩm', {
        description: errorMessage,
      });
      setError(errorMessage);
    },
    onSuccess: (data) => {
      if (data) {
        setCart(data);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: cartKeys.detail() });
    },
  });

  // ============================================
  // CLEAR CART MUTATION
  // ============================================
  const clearCartMutation = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error('Vui lòng đăng nhập');
      await cartApi.clear(token);
      return null;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: cartKeys.detail() });

      const previousCart = cart;
      setCart(null);

      return { previousCart };
    },
    onError: (err, _variables, context) => {
      // ROLLBACK
      if (context?.previousCart) {
        setCart(context.previousCart);
      }

      const errorMessage = err instanceof Error ? err.message : 'Không thể xóa giỏ hàng';
      toast.error('Lỗi xóa giỏ hàng', {
        description: errorMessage,
      });
    },
    onSuccess: () => {
      silentClearRef.current = false;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: cartKeys.detail() });
    },
  });

  // ============================================
  // AUTH STATE SYNC
  // ============================================

  // Tiki/Shopee style: Clear guest cart on app load if not authenticated
  useEffect(() => {
    if (status === 'unauthenticated' && !hasCleared.current) {
      hasCleared.current = true;
      clearCartOnLogout();
      // Clear query cache
      queryClient.removeQueries({ queryKey: cartKeys.detail() });
    }
    if (status === 'authenticated') {
      hasCleared.current = false;
    }
  }, [status, clearCartOnLogout, queryClient]);

  // Sync cart when auth state changes
  useEffect(() => {
    const wasAuthenticated = prevAuthRef.current;
    const nowAuthenticated = isAuthenticated;

    if (wasAuthenticated !== nowAuthenticated) {
      prevAuthRef.current = nowAuthenticated;

      if (nowAuthenticated) {
        // User just logged in - fetch server cart
        refetchCart();
      } else {
        // User just logged out - clear local cart
        clearCartOnLogout();
        queryClient.removeQueries({ queryKey: cartKeys.detail() });
      }
    }
  }, [isAuthenticated, refetchCart, clearCartOnLogout, queryClient]);

  // ============================================
  // ACTION WRAPPERS
  // ============================================
  const addItem = useCallback(
    (item: CartItem) => {
      if (!isAuthenticated) {
        toast.error('Vui lòng đăng nhập', {
          description: 'Bạn cần đăng nhập để thêm sản phẩm vào giỏ hàng',
        });
        return;
      }
      addItemMutation.mutate(item);
    },
    [isAuthenticated, addItemMutation]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        // Clear any pending debounce for this product
        if (updateDebounceRef.current[productId]) {
          clearTimeout(updateDebounceRef.current[productId]);
          delete updateDebounceRef.current[productId];
        }
        removeItemMutation.mutate(productId);
        return;
      }

      // Immediate optimistic update (Shopee pattern — instant UI, no spinner)
      if (cart) {
        const newItems = cart.items.map(item =>
          item.productId === productId ? { ...item, quantity } : item
        );
        const totals = calculateCartTotals(newItems);
        setCart({
          ...cart,
          items: newItems,
          ...totals,
          updatedAt: new Date().toISOString(),
        });
      }

      // Debounce API call — rapid +/- clicks collapse into single request
      if (updateDebounceRef.current[productId]) {
        clearTimeout(updateDebounceRef.current[productId]);
      }
      updateDebounceRef.current[productId] = setTimeout(() => {
        delete updateDebounceRef.current[productId];
        updateQuantityMutation.mutate({ productId, quantity });
      }, 300);
    },
    [cart, setCart, updateQuantityMutation, removeItemMutation]
  );

  const removeItem = useCallback(
    (productId: string) => {
      removeItemMutation.mutate(productId);
    },
    [removeItemMutation]
  );

  const clearCart = useCallback((options?: { silent?: boolean }) => {
    if (options?.silent) {
      silentClearRef.current = true;
    }
    clearCartMutation.mutate();
  }, [clearCartMutation]);

  const dismissError = useCallback(() => {
    setError(null);
  }, [setError]);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      Object.values(updateDebounceRef.current).forEach(clearTimeout);
    };
  }, []);

  // ============================================
  // COMPUTED VALUES
  // ============================================
  const isLoading = isFetching;

  // isSyncing only for blocking operations (add to cart, clear cart)
  // Quantity updates + remove use optimistic UI — no spinner needed
  const isSyncing = addItemMutation.isPending || clearCartMutation.isPending;

  const itemCount = cart?.totalItems || 0;
  const totalAmount = cart?.totalAmount || 0;
  const items = cart?.items || [];
  const isEmpty = items.length === 0;

  return {
    // State
    cart,
    items,
    itemCount,
    totalAmount,
    isEmpty,
    isLoading,
    isSyncing,
    error,
    isAuthenticated,

    // Actions
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    dismissError,

    // Mutation states for fine-grained control
    mutations: {
      addItem: addItemMutation,
      updateQuantity: updateQuantityMutation,
      removeItem: removeItemMutation,
      clearCart: clearCartMutation,
    },
  };
}

/**
 * Helper function to create a cart item from product data
 */
export function createCartItem(product: {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  images?: Array<{ url: string; primary?: boolean }>;
}, quantity: number = 1): CartItem {
  const primaryImage = product.images?.find(img => img.primary) || product.images?.[0];

  return {
    productId: product.id,
    productName: product.name,
    productSlug: product.slug,
    productImage: primaryImage?.url,
    sku: product.sku,
    price: product.price,
    quantity,
  };
}
