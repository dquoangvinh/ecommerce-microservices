'use client';

import { useQuery } from '@tanstack/react-query';
import { config } from '@/config';
import { type ProductData } from '../products/product-card';
import { type BannerData } from '../hero/hero-carousel';
import type { Product } from '@/types';
import { fetchCategoryTree, type CategoryTreeItem } from '@/lib/api/categories';

const { endpoints } = config;

// =============================================================================
// TRANSFORMER: Backend Product → Frontend ProductData
// Following TanStack Query best practices with stable function reference
// @see https://tkdodo.eu/blog/react-query-data-transformations
// =============================================================================

/**
 * Get primary image URL from backend Product
 * Handles multiple fallback scenarios for robustness
 */
function getProductImageUrl(product: Product): string {
  // Priority 1: thumbnailUrl (optimized for listing)
  if (product.thumbnailUrl) {
    return product.thumbnailUrl;
  }

  // Priority 2: Primary image from images array
  if (product.images?.length > 0) {
    const primaryImage = product.images.find((img) => img.primary);
    if (primaryImage?.url) {
      return primaryImage.url;
    }
    // Fallback to first image
    if (product.images[0]?.url) {
      return product.images[0].url;
    }
  }

  // Priority 3: Placeholder
  return config.images.productFallback;
}

/**
 * Generate badges based on product attributes
 */
function generateProductBadges(product: Product): ProductData['badges'] {
  const badges: ProductData['badges'] = [];

  // Check if product is new (created within last 7 days)
  const createdDate = new Date(product.createdAt);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  if (createdDate > sevenDaysAgo) {
    badges.push({ text: 'Mới', variant: 'new' });
  }

  // Check if on sale
  if (product.compareAtPrice && product.compareAtPrice > product.price) {
    const discount = Math.round(
      ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
    );
    if (discount >= 20) {
      badges.push({ text: `Giảm ${discount}%`, variant: 'sale' });
    }
  }

  // Check if featured/hot
  if (product.featured) {
    badges.push({ text: 'HOT', variant: 'hot' });
  }

  // Check if bestseller (high sold count)
  if (product.soldCount && product.soldCount > 1000) {
    badges.push({ text: 'Bán chạy', variant: 'bestseller' });
  }

  return badges.length > 0 ? badges : undefined;
}

/**
 * Transform backend Product to frontend ProductData
 * Stable function reference for TanStack Query select option
 */
export function transformProductToProductData(product: Product): ProductData {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    image: getProductImageUrl(product),
    price: product.price,
    // Only expose `originalPrice` when there is a real discount. Equal or
    // lower compare-at values would render a misleading strikethrough in the
    // downstream homepage cards (see compare-price audit). Centralising the
    // guard here means consumer components stay simple.
    originalPrice:
      product.compareAtPrice && product.compareAtPrice > product.price
        ? product.compareAtPrice
        : undefined,
    rating: product.averageRating ?? 0,
    reviewCount: product.reviewCount ?? 0,
    soldCount: product.soldCount,
    badges: generateProductBadges(product),
    inStock: product.status === 'ACTIVE',
  };
}

/**
 * Transform array of Products to ProductData[]
 * Used as TanStack Query select function
 */
export const selectProductData = (products: Product[]): ProductData[] =>
  products.map(transformProductToProductData);

// API Response types
interface HomepageDataResponse {
  heroBanners: BannerData[];
  featuredProducts: ProductData[];
  newArrivals: ProductData[];
  bestSellers: ProductData[];
  recommendations: {
    forYou: ProductData[];
    recentlyViewed: ProductData[];
    boughtTogether: ProductData[];
    trending: ProductData[];
  };
}

// Fetch functions
async function fetchHomepageData(): Promise<HomepageDataResponse> {
  const response = await fetch('/api/homepage');
  if (!response.ok) {
    throw new Error('Failed to fetch homepage data');
  }
  return response.json();
}

async function fetchProducts(params: string): Promise<Product[]> {
  // Fetch raw Product[] from API
  const response = await fetch(`${endpoints.products}?${params}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch products: ${params}`);
  }
  const result = await response.json();
  // Handle paginated response - returns raw Product[]
  return result.data?.content || result.data || result.content || [];
}

async function fetchRecommendations(
  type: 'for-you' | 'recently-viewed' | 'bought-together' | 'trending'
): Promise<Product[]> {
  // Recommendations endpoint - returns raw Product[]
  const response = await fetch(`${endpoints.products}/recommendations/${type}`);
  if (!response.ok) {
    // Return empty array instead of throwing for recommendations
    if (response.status === 404) return [];
    throw new Error(`Failed to fetch ${type} recommendations`);
  }
  const result = await response.json();
  return result.data || result;
}

// React Query hooks
export function useHomepageData() {
  return useQuery({
    queryKey: ['homepage'],
    queryFn: fetchHomepageData,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
  });
}

export function useFeaturedProducts() {
  return useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => fetchProducts('featured=true&size=12'),
    select: selectProductData, // Transform Product[] → ProductData[]
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useNewArrivals() {
  return useQuery({
    queryKey: ['products', 'new-arrivals'],
    queryFn: () => fetchProducts('sort=createdAt,desc&size=12'),
    select: selectProductData, // Transform Product[] → ProductData[]
    staleTime: 5 * 60 * 1000,
  });
}

export function useBestSellers() {
  return useQuery({
    queryKey: ['products', 'best-sellers'],
    queryFn: () => fetchProducts('sort=soldCount,desc&size=12'),
    select: selectProductData, // Transform Product[] → ProductData[]
    staleTime: 5 * 60 * 1000,
  });
}

export function useRecommendations(
  type: 'for-you' | 'recently-viewed' | 'bought-together' | 'trending',
  enabled: boolean = true
) {
  return useQuery({
    queryKey: ['recommendations', type],
    queryFn: () => fetchRecommendations(type),
    select: selectProductData, // Transform Product[] → ProductData[]
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: fetchCategoryTree,
    staleTime: 10 * 60 * 1000, // 10 min — categories rarely change
    gcTime: 30 * 60 * 1000,
  });
}

// Newsletter subscription (internal Next.js API route)
export async function subscribeToNewsletter(email: string): Promise<void> {
  const response = await fetch('/api/newsletter/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Subscription failed');
  }
}

