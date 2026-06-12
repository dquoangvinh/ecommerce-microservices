'use client';

import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { api } from '@/lib/api/client';
import { productsApi } from '@/lib/api/products';
import { config } from '@/config';
import { STALE_TIME, CACHE_TIME } from '@/components/providers';
import type { Product, Review, Category, ApiResponse, PageResponse } from '@/types';

// Query keys for cache management
export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filters: ProductFilters) => [...productKeys.lists(), filters] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
  byIds: (ids: readonly string[]) => [...productKeys.all, 'byIds', [...ids].sort()] as const,
  slug: (slug: string) => [...productKeys.all, 'slug', slug] as const,
  reviews: (productId: string) => [...productKeys.all, productId, 'reviews'] as const,
  featured: () => [...productKeys.all, 'featured'] as const,
};

export const categoryKeys = {
  all: ['categories'] as const,
  list: () => [...categoryKeys.all, 'list'] as const,
  detail: (slug: string) => [...categoryKeys.all, 'detail', slug] as const,
};

// Types
export interface ProductFilters {
  page?: number;
  size?: number;
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  featured?: boolean;
  status?: string;
  /** Internal flag for infinite query cache key differentiation */
  infinite?: boolean;
}

// Fetch functions using centralized api client
async function fetchProducts(filters: ProductFilters = {}): Promise<PageResponse<Product>> {
  const params = new URLSearchParams();

  if (filters.page !== undefined) params.set('page', filters.page.toString());
  if (filters.size !== undefined) params.set('size', filters.size.toString());
  if (filters.category) params.set('category', filters.category);
  if (filters.search) params.set('search', filters.search);
  if (filters.minPrice !== undefined) params.set('minPrice', filters.minPrice.toString());
  if (filters.maxPrice !== undefined) params.set('maxPrice', filters.maxPrice.toString());
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.featured !== undefined) params.set('featured', filters.featured.toString());
  if (filters.status) params.set('status', filters.status);

  const response = await api.get<ApiResponse<PageResponse<Product>>>(
    `${config.endpoints.products}?${params.toString()}`
  );
  return response.data || { content: [], totalElements: 0, totalPages: 0, first: true, last: true, page: 0, size: 20 };
}

async function fetchProductBySlug(slug: string): Promise<Product | null> {
  try {
    const response = await api.get<ApiResponse<Product>>(
      `${config.endpoints.products}/slug/${slug}`
    );
    return response.data || null;
  } catch (err) {
    if (err && typeof err === 'object' && 'status' in err && (err as { status: number }).status === 404) return null;
    throw err;
  }
}

async function fetchProductById(id: string): Promise<Product | null> {
  try {
    const response = await api.get<ApiResponse<Product>>(
      `${config.endpoints.products}/${id}`
    );
    return response.data || null;
  } catch (err) {
    if (err && typeof err === 'object' && 'status' in err && (err as { status: number }).status === 404) return null;
    throw err;
  }
}

async function fetchProductReviews(productId: string, page = 0, size = 10): Promise<PageResponse<Review>> {
  try {
    const response = await api.get<ApiResponse<PageResponse<Review>>>(
      `${config.endpoints.products}/${productId}/reviews?page=${page}&size=${size}`
    );
    return response.data || { content: [], totalElements: 0, totalPages: 0, first: true, last: true, page: 0, size };
  } catch {
    return { content: [], totalElements: 0, totalPages: 0, first: true, last: true, page: 0, size };
  }
}

async function fetchCategories(): Promise<Category[]> {
  const response = await api.get<ApiResponse<Category[] | PageResponse<Category>>>(
    config.endpoints.categories
  );

  if (Array.isArray(response.data)) {
    return response.data;
  }

  return (response.data as PageResponse<Category>)?.content || [];
}

// Query hooks

/**
 * Fetch paginated products with filters
 */
export function useProducts(filters: ProductFilters = {}) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: () => fetchProducts(filters),
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch products with infinite scroll
 */
export function useInfiniteProducts(filters: Omit<ProductFilters, 'page'> = {}) {
  return useInfiniteQuery({
    queryKey: productKeys.list({ ...filters, infinite: true }),
    queryFn: ({ pageParam = 0 }) => fetchProducts({ ...filters, page: pageParam }),
    getNextPageParam: (lastPage) => (lastPage.last ? undefined : lastPage.page + 1),
    initialPageParam: 0,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch single product by slug
 */
export function useProductBySlug(slug: string | null | undefined) {
  return useQuery({
    queryKey: productKeys.slug(slug || ''),
    queryFn: () => fetchProductBySlug(slug!),
    enabled: !!slug,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Fetch single product by ID
 */
export function useProductById(id: string | null | undefined) {
  return useQuery({
    queryKey: productKeys.detail(id || ''),
    queryFn: () => fetchProductById(id!),
    enabled: !!id,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
  });
}

/**
 * Batch-fetch products by IDs.
 *
 * - Stable queryKey via sorted ids (so [a,b] and [b,a] share cache).
 * - Seeds per-id cache after fetch so `useProductById(id)` hits cache instantly
 *   without another request (TkDodo: "Seeding the Query Cache").
 * - Uses `select` to return a stable `{ list, map }` shape — consumers that only
 *   read `.map` won't re-render when query object identity changes.
 */
export function useProductsByIds(ids: readonly string[] | undefined) {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const uniqueIds = ids ? [...new Set(ids)] : [];

  return useQuery({
    queryKey: productKeys.byIds(uniqueIds),
    queryFn: async () => {
      const response = await productsApi.getByIds(uniqueIds, session?.accessToken);
      const list = response.data ?? [];
      // Seed per-id cache so useProductById(id) is instant next time
      list.forEach((p) => {
        queryClient.setQueryData(productKeys.detail(p.id), p);
      });
      return list;
    },
    enabled: uniqueIds.length > 0,
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
    select: (list) => ({
      list,
      map: new Map(list.map((p) => [p.id, p] as const)),
    }),
  });
}

/**
 * Fetch product reviews with infinite scroll
 */
export function useProductReviews(productId: string | null | undefined) {
  return useInfiniteQuery({
    queryKey: productKeys.reviews(productId || ''),
    queryFn: ({ pageParam = 0 }) => fetchProductReviews(productId!, pageParam),
    getNextPageParam: (lastPage) => (lastPage.last ? undefined : lastPage.page + 1),
    initialPageParam: 0,
    enabled: !!productId,
    staleTime: STALE_TIME.products,
  });
}

/**
 * Fetch featured products
 */
export function useFeaturedProducts(limit = 10) {
  return useQuery({
    queryKey: productKeys.featured(),
    queryFn: () => fetchProducts({ featured: true, status: 'ACTIVE', size: limit }),
    staleTime: STALE_TIME.products,
    gcTime: CACHE_TIME.products,
    select: (data) => data.content,
  });
}

/**
 * Fetch all categories
 */
export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.list(),
    queryFn: fetchCategories,
    staleTime: STALE_TIME.categories,
    gcTime: CACHE_TIME.categories,
  });
}

/**
 * Prefetch product data (for use in server components or route handlers)
 */
export function usePrefetchProduct(queryClient: ReturnType<typeof useQueryClient>) {
  return {
    prefetchBySlug: (slug: string) =>
      queryClient.prefetchQuery({
        queryKey: productKeys.slug(slug),
        queryFn: () => fetchProductBySlug(slug),
        staleTime: STALE_TIME.products,
      }),
    prefetchById: (id: string) =>
      queryClient.prefetchQuery({
        queryKey: productKeys.detail(id),
        queryFn: () => fetchProductById(id),
        staleTime: STALE_TIME.products,
      }),
  };
}

/**
 * Invalidate product cache
 */
export function useInvalidateProducts() {
  const queryClient = useQueryClient();

  return {
    invalidateAll: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
    invalidateList: () => queryClient.invalidateQueries({ queryKey: productKeys.lists() }),
    invalidateProduct: (id: string) =>
      queryClient.invalidateQueries({ queryKey: productKeys.detail(id) }),
    invalidateProductSlug: (slug: string) =>
      queryClient.invalidateQueries({ queryKey: productKeys.slug(slug) }),
  };
}
