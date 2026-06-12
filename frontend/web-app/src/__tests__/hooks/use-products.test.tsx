/**
 * Unit tests for use-products.ts hook
 *
 * Tests the product data fetching hooks including:
 * - useProducts (paginated list)
 * - useProductBySlug (single product)
 * - useFeaturedProducts
 * - useCategories
 * - Query key generation
 */

import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import {
  useProducts,
  useProductBySlug,
  useFeaturedProducts,
  useCategories,
  productKeys,
  categoryKeys,
} from '@/hooks/use-products';
import { createMockProduct, createMockCategory, createMockApiResponse } from '../utils/mock-data';

// Create wrapper with QueryClient
function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };
}

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('productKeys', () => {
  it('should generate correct query keys', () => {
    expect(productKeys.all).toEqual(['products']);
    expect(productKeys.lists()).toEqual(['products', 'list']);
    expect(productKeys.list({ page: 1 })).toEqual(['products', 'list', { page: 1 }]);
    expect(productKeys.details()).toEqual(['products', 'detail']);
    expect(productKeys.detail('123')).toEqual(['products', 'detail', '123']);
    expect(productKeys.slug('test-product')).toEqual(['products', 'slug', 'test-product']);
    expect(productKeys.featured()).toEqual(['products', 'featured']);
    expect(productKeys.reviews('123')).toEqual(['products', '123', 'reviews']);
  });
});

describe('categoryKeys', () => {
  it('should generate correct query keys', () => {
    expect(categoryKeys.all).toEqual(['categories']);
    expect(categoryKeys.list()).toEqual(['categories', 'list']);
    expect(categoryKeys.detail('electronics')).toEqual(['categories', 'detail', 'electronics']);
  });
});

describe('useProducts', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should fetch products successfully', async () => {
    const mockProducts = [
      createMockProduct({ id: '1', name: 'Product 1' }),
      createMockProduct({ id: '2', name: 'Product 2' }),
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () =>
        createMockApiResponse({
          content: mockProducts,
          totalElements: 2,
          totalPages: 1,
          first: true,
          last: true,
          number: 0,
          size: 20,
        }),
    });

    const { result } = renderHook(() => useProducts(), {
      wrapper: createWrapper(),
    });

    // Initially loading
    expect(result.current.isLoading).toBe(true);

    // Wait for data
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.content).toHaveLength(2);
    expect(result.current.data?.content[0].name).toBe('Product 1');
  });

  it('should fetch products with filters', async () => {
    const mockProducts = [createMockProduct()];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () =>
        createMockApiResponse({
          content: mockProducts,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
          number: 0,
          size: 10,
        }),
    });

    const filters = {
      page: 0,
      size: 10,
      category: 'electronics',
      minPrice: 100000,
      maxPrice: 500000,
      search: 'phone',
    };

    const { result } = renderHook(() => useProducts(filters), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    // Verify fetch was called with correct URL params
    const fetchCall = mockFetch.mock.calls[0][0];
    expect(fetchCall).toContain('page=0');
    expect(fetchCall).toContain('size=10');
    expect(fetchCall).toContain('category=electronics');
    expect(fetchCall).toContain('minPrice=100000');
    expect(fetchCall).toContain('maxPrice=500000');
    expect(fetchCall).toContain('search=phone');
  });

  it('should handle fetch error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    const { result } = renderHook(() => useProducts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });
});

describe('useProductBySlug', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should fetch product by slug', async () => {
    const mockProduct = createMockProduct({ slug: 'test-product' });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockApiResponse(mockProduct),
    });

    const { result } = renderHook(() => useProductBySlug('test-product'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.slug).toBe('test-product');
  });

  it('should not fetch when slug is null', async () => {
    const { result } = renderHook(() => useProductBySlug(null), {
      wrapper: createWrapper(),
    });

    // Should not be loading or fetching since query is disabled
    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('should return null for 404', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
    });

    const { result } = renderHook(() => useProductBySlug('non-existent'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toBeNull();
  });
});

describe('useFeaturedProducts', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should fetch featured products', async () => {
    const mockProducts = [
      createMockProduct({ id: '1', featured: true }),
      createMockProduct({ id: '2', featured: true }),
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () =>
        createMockApiResponse({
          content: mockProducts,
          totalElements: 2,
          totalPages: 1,
          first: true,
          last: true,
          number: 0,
          size: 10,
        }),
    });

    const { result } = renderHook(() => useFeaturedProducts(10), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    // useFeaturedProducts selects just the content array
    expect(result.current.data).toHaveLength(2);

    // Verify featured=true was passed
    const fetchCall = mockFetch.mock.calls[0][0];
    expect(fetchCall).toContain('featured=true');
    expect(fetchCall).toContain('status=ACTIVE');
  });
});

describe('useCategories', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should fetch categories (array response)', async () => {
    const mockCategories = [
      createMockCategory({ id: '1', name: 'Electronics' }),
      createMockCategory({ id: '2', name: 'Clothing' }),
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockApiResponse(mockCategories),
    });

    const { result } = renderHook(() => useCategories(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toHaveLength(2);
    expect(result.current.data?.[0].name).toBe('Electronics');
  });

  it('should fetch categories (paginated response)', async () => {
    const mockCategories = [
      createMockCategory({ id: '1', name: 'Electronics' }),
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () =>
        createMockApiResponse({
          content: mockCategories,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
          number: 0,
          size: 20,
        }),
    });

    const { result } = renderHook(() => useCategories(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toHaveLength(1);
  });

  it('should handle category fetch error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    const { result } = renderHook(() => useCategories(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });
});
