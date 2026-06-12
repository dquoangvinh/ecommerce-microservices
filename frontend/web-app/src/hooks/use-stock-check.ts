'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { CartItem } from '@/types';
import { inventoryApi } from '@/lib/api/inventory';

/**
 * Stock status for individual items
 */
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

/**
 * Stock check result for a single item
 */
export interface StockCheckResult {
  productId: string;
  productName: string;
  requestedQuantity: number;
  availableQuantity: number;
  status: StockStatus;
  maxAllowed: number;
  isAvailable: boolean;
  lowStockThreshold: number;
}

/**
 * Overall stock validation result
 */
export interface StockValidationResult {
  isValid: boolean;
  hasOutOfStock: boolean;
  hasLowStock: boolean;
  items: StockCheckResult[];
  outOfStockItems: StockCheckResult[];
  lowStockItems: StockCheckResult[];
  timestamp: number;
}

/**
 * Configuration for stock check hook
 */
export interface UseStockCheckConfig {
  /** Enable real-time polling (default: false) */
  enablePolling?: boolean;
  /** Polling interval in ms (default: 30000) */
  pollingInterval?: number;
  /** Low stock threshold percentage (default: 10) */
  lowStockThreshold?: number;
  /** API endpoint for stock check */
  endpoint?: string;
  /** Enable automatic revalidation on cart changes */
  revalidateOnCartChange?: boolean;
}

const DEFAULT_CONFIG: Required<UseStockCheckConfig> = {
  enablePolling: false,
  pollingInterval: 30000, // 30 seconds
  lowStockThreshold: 10,
  endpoint: '/api/inventory/check-stock',
  revalidateOnCartChange: true,
};

/**
 * Check stock availability via inventory-service batch API
 */
async function checkStockAPI(
  items: CartItem[],
): Promise<StockCheckResult[]> {
  const productIds = items.map((item) => item.productId);

  try {
    const availabilities = await inventoryApi.batchCheckAvailability(productIds);

    return items.map((item) => {
      const stock = availabilities[item.productId];
      const availableQuantity = stock?.totalAvailable ?? 0;
      const lowStockThreshold = 5;
      const isAvailable = availableQuantity >= item.quantity;

      let status: StockStatus;
      if (availableQuantity === 0) {
        status = 'out_of_stock';
      } else if (availableQuantity <= lowStockThreshold) {
        status = 'low_stock';
      } else {
        status = 'in_stock';
      }

      return {
        productId: item.productId,
        productName: item.productName,
        requestedQuantity: item.quantity,
        availableQuantity,
        status,
        maxAllowed: Math.min(availableQuantity, 99),
        isAvailable,
        lowStockThreshold,
      };
    });
  } catch {
    // On API error, return items as in_stock to avoid blocking the user
    return items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      requestedQuantity: item.quantity,
      availableQuantity: 99,
      status: 'in_stock' as StockStatus,
      maxAllowed: 99,
      isAvailable: true,
      lowStockThreshold: 5,
    }));
  }
}

/**
 * Hook for checking stock availability before payment
 *
 * @example
 * ```tsx
 * function CheckoutPage() {
 *   const { items } = useCart();
 *   const {
 *     validation,
 *     isLoading,
 *     checkStock,
 *     outOfStockItems,
 *     hasIssues
 *   } = useStockCheck(items, { enablePolling: true });
 *
 *   if (hasIssues) {
 *     return <StockWarning items={outOfStockItems} />;
 *   }
 *
 *   return <CheckoutForm />;
 * }
 * ```
 */
export function useStockCheck(
  cartItems: CartItem[],
  config: UseStockCheckConfig = {}
) {
  const queryClient = useQueryClient();
  const mergedConfig = { ...DEFAULT_CONFIG, ...config };

  const cartItemsRef = useRef<CartItem[]>(cartItems);
  const [lastValidation, setLastValidation] = useState<StockValidationResult | null>(null);

  // Track cart changes for revalidation
  useEffect(() => {
    const hasChanged = JSON.stringify(cartItemsRef.current) !== JSON.stringify(cartItems);
    if (hasChanged && mergedConfig.revalidateOnCartChange) {
      cartItemsRef.current = cartItems;
      queryClient.invalidateQueries({ queryKey: ['stock-check'] });
    }
  }, [cartItems, mergedConfig.revalidateOnCartChange, queryClient]);

  // Stock check query
  const {
    data: stockResults,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['stock-check', cartItems.map((i) => `${i.productId}:${i.quantity}`).join(',')],
    queryFn: () => checkStockAPI(cartItems),
    enabled: cartItems.length > 0,
    refetchInterval: mergedConfig.enablePolling ? mergedConfig.pollingInterval : false,
    staleTime: 10000, // 10 seconds
    gcTime: 60000, // 1 minute (formerly cacheTime)
  });

  // Process results into validation
  const processValidation = useCallback(
    (results: StockCheckResult[]): StockValidationResult => {
      const outOfStockItems = results.filter((r) => r.status === 'out_of_stock');
      const lowStockItems = results.filter((r) => r.status === 'low_stock');
      const hasOutOfStock = outOfStockItems.length > 0;
      const hasLowStock = lowStockItems.length > 0;
      const isValid = results.every((r) => r.isAvailable);

      return {
        isValid,
        hasOutOfStock,
        hasLowStock,
        items: results,
        outOfStockItems,
        lowStockItems,
        timestamp: Date.now(),
      };
    },
    []
  );

  // Update validation when results change
  useEffect(() => {
    if (stockResults) {
      setLastValidation(processValidation(stockResults));
    }
  }, [stockResults, processValidation]);

  // Manual stock check
  const checkStock = useCallback(async () => {
    const result = await refetch();
    if (result.data) {
      const validation = processValidation(result.data);
      setLastValidation(validation);
      return validation;
    }
    return null;
  }, [refetch, processValidation]);

  // Get stock status for a specific item
  const getItemStock = useCallback(
    (productId: string): StockCheckResult | undefined => {
      return stockResults?.find((r) => r.productId === productId);
    },
    [stockResults]
  );

  // Invalidate cache
  const invalidateStock = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['stock-check'] });
  }, [queryClient]);

  return {
    /** Stock validation result */
    validation: lastValidation,
    /** Individual stock results */
    stockResults: stockResults || [],
    /** Loading state */
    isLoading,
    /** Fetching state (including background refetch) */
    isFetching,
    /** Error state */
    isError,
    /** Error object */
    error,
    /** Manual stock check function */
    checkStock,
    /** Get stock status for specific item */
    getItemStock,
    /** Invalidate stock cache */
    invalidateStock,
    /** Whether there are any stock issues */
    hasIssues: lastValidation ? !lastValidation.isValid : false,
    /** Out of stock items */
    outOfStockItems: lastValidation?.outOfStockItems || [],
    /** Low stock items */
    lowStockItems: lastValidation?.lowStockItems || [],
    /** Whether all items are available */
    allAvailable: lastValidation?.isValid ?? true,
  };
}

/**
 * Hook for real-time stock indicator on a single product
 */
export function useProductStock(productId: string, quantity: number = 1) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['product-stock', productId, quantity],
    queryFn: async () => {
      const results = await checkStockAPI(
        [{ productId, productName: '', productSlug: '', sku: '', price: 0, quantity }],
      );
      return results[0];
    },
    staleTime: 30000, // 30 seconds
    gcTime: 60000, // 1 minute
  });

  return {
    stock: data,
    isLoading,
    refetch,
    status: data?.status || 'in_stock',
    isAvailable: data?.isAvailable ?? true,
    availableQuantity: data?.availableQuantity ?? 0,
  };
}

export default useStockCheck;
