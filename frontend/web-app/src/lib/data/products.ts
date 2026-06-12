import { cache } from 'react';
import { cacheLife } from 'next/cache';
import { config } from '@/config';
import type { Product, Review, Category, ApiResponse, PageResponse } from '@/types';

/**
 * Server-side data fetching utilities with React cache
 *
 * These functions are memoized with React cache() to prevent
 * duplicate requests when called from both generateMetadata and page components.
 *
 * @see https://nextjs.org/docs/app/getting-started/metadata-and-og-images#memoizing-data-requests
 */

const API_BASE_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

/**
 * Fetch product by slug - memoized
 */
export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  'use cache';
  cacheLife('product');
  try {
    const response = await fetch(
      `${API_BASE_URL}${config.endpoints.products}/slug/${slug}`,
      {
        next: { revalidate: 60 }, // Cache for 60 seconds
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`Failed to fetch product: ${response.status}`);
    }

    const data: ApiResponse<Product> = await response.json();
    return data.data || null;
  } catch (error) {
    console.error('Error fetching product by slug:', error);
    return null;
  }
});

/**
 * Fetch product by ID - memoized
 */
export const getProductById = cache(async (id: string): Promise<Product | null> => {
  try {
    const response = await fetch(
      `${API_BASE_URL}${config.endpoints.products}/${id}`,
      {
        next: { revalidate: 60 },
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`Failed to fetch product: ${response.status}`);
    }

    const data: ApiResponse<Product> = await response.json();
    return data.data || null;
  } catch (error) {
    console.error('Error fetching product by ID:', error);
    return null;
  }
});

/**
 * Fetch product reviews - memoized.
 *
 * BE default sort = createdAt DESC (newest first). Limit 100 gives the client
 * component enough data to sort/filter locally without per-sort round-trips.
 * If a product exceeds 100 reviews, switch to BE-side pagination + `?sort=`
 * passthrough (out of scope for the current thesis dataset).
 */
export const getProductReviews = cache(
  async (productId: string, limit = 100): Promise<Review[]> => {
    try {
      const response = await fetch(
        `${API_BASE_URL}${config.endpoints.products}/${productId}/reviews?size=${limit}`,
        {
          next: { revalidate: 300 }, // Cache for 5 minutes
        }
      );

      if (!response.ok) {
        return [];
      }

      const data: ApiResponse<PageResponse<Review>> = await response.json();
      return data.data?.content || [];
    } catch (error) {
      console.error('Error fetching product reviews:', error);
      return [];
    }
  }
);

/**
 * Fetch featured products - memoized
 */
export const getFeaturedProducts = cache(async (limit = 10): Promise<Product[]> => {
  try {
    const response = await fetch(
      `${API_BASE_URL}${config.endpoints.products}?featured=true&status=ACTIVE&size=${limit}`,
      {
        next: { revalidate: 300 }, // Cache for 5 minutes
      }
    );

    if (!response.ok) {
      return [];
    }

    const data: ApiResponse<PageResponse<Product>> = await response.json();
    return data.data?.content || [];
  } catch (error) {
    console.error('Error fetching featured products:', error);
    return [];
  }
});

/**
 * Fetch all products for sitemap - memoized
 */
export const getAllProductsForSitemap = cache(async (): Promise<{ slug: string; updatedAt: string }[]> => {
  const products: { slug: string; updatedAt: string }[] = [];
  let page = 0;
  const size = 100;
  let hasMore = true;

  try {
    while (hasMore) {
      const response = await fetch(
        `${API_BASE_URL}${config.endpoints.products}?status=ACTIVE&page=${page}&size=${size}`,
        {
          next: { revalidate: 3600 }, // Cache for 1 hour
        }
      );

      if (!response.ok) {
        break;
      }

      const data: ApiResponse<PageResponse<Product>> = await response.json();
      const content = data.data?.content || [];

      products.push(
        ...content.map((p) => ({
          slug: p.slug,
          updatedAt: p.updatedAt,
        }))
      );

      hasMore = !data.data?.last && content.length === size;
      page++;

      // Safety limit
      if (page > 100) break;
    }
  } catch (error) {
    console.error('Error fetching products for sitemap:', error);
  }

  return products;
});

/**
 * Fetch all categories - memoized
 */
export const getAllCategories = cache(async (): Promise<Category[]> => {
  try {
    const response = await fetch(
      `${API_BASE_URL}${config.endpoints.categories}`,
      {
        next: { revalidate: 3600 }, // Cache for 1 hour
      }
    );

    if (!response.ok) {
      return [];
    }

    const data: ApiResponse<Category[] | PageResponse<Category>> = await response.json();

    // Handle both array and paginated response
    if (Array.isArray(data.data)) {
      return data.data;
    }

    return (data.data as PageResponse<Category>)?.content || [];
  } catch (error) {
    console.error('Error fetching categories:', error);
    return [];
  }
});

/**
 * Fetch all categories for sitemap - memoized
 */
export const getAllCategoriesForSitemap = cache(async (): Promise<{ slug: string }[]> => {
  const categories = await getAllCategories();
  return categories.map((c) => ({ slug: c.slug }));
});
