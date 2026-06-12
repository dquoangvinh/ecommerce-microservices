'use client';

import { useMemo, lazy, Suspense } from 'react';

// Above-fold components (loaded eagerly)
import { HeroSection } from './hero';
import { TrustBadgeRow } from './trust-badges';
import { CategorySidebar, CategoryGridMobile } from './categories';
import { SkipLink, ProductListJsonLd } from './utils';
import { demoProducts } from './products';
import type { ProductData } from './products/product-card';

// Below-fold components (lazy loaded to reduce initial JS bundle)
const ProductSection = lazy(() =>
  import('./products/product-section').then(m => ({ default: m.ProductSection }))
);
const RecentlyViewed = lazy(() =>
  import('@/components/recommendations/recently-viewed').then(m => ({ default: m.RecentlyViewed }))
);
const TrendingProducts = lazy(() =>
  import('@/components/recommendations/trending-products').then(m => ({ default: m.TrendingProducts }))
);

// API hooks for data fetching only
import {
  useFeaturedProducts,
  useNewArrivals,
  useBestSellers,
  useCategories,
} from './api';
import { mapApiToSidebarCategories } from './categories/category-data';

/** Lightweight skeleton for lazy-loaded sections */
function SectionSkeleton() {
  return (
    <div className="py-6">
      <div className="h-64 bg-muted/50 rounded-xl animate-pulse" />
    </div>
  );
}

export function Homepage() {
  // Fetch categories
  const { data: apiCategories } = useCategories();
  const sidebarCategories = apiCategories
    ? mapApiToSidebarCategories(apiCategories)
    : undefined; // undefined → components use defaultCategories fallback

  // Fetch data
  const { data: featuredProducts, isLoading: featuredLoading } = useFeaturedProducts();
  const { data: newArrivals, isLoading: newArrivalsLoading } = useNewArrivals();
  const { data: bestSellers, isLoading: bestSellersLoading } = useBestSellers();

  // Limit products to 6 per section; use API data if available, demo as fallback
  const limitedFeatured = useMemo(
    () => (featuredProducts && featuredProducts.length > 0 ? featuredProducts : demoProducts).slice(0, 6),
    [featuredProducts]
  );
  const limitedNewArrivals = useMemo(
    () => (newArrivals && newArrivals.length > 0 ? newArrivals : demoProducts).slice(0, 6),
    [newArrivals]
  );
  const limitedBestSellers = useMemo(
    () => (bestSellers && bestSellers.length > 0 ? bestSellers : demoProducts).slice(0, 6),
    [bestSellers]
  );

  return (
    <>
      {/* Skip Link for accessibility */}
      <SkipLink />

      {/* SEO: Structured data for featured products */}
      {featuredProducts && featuredProducts.length > 0 && (
        <ProductListJsonLd
          products={featuredProducts}
          listName="Sản phẩm nổi bật"
        />
      )}

      {/* Tiki-style 2-column layout: sidebar (homepage only) + content */}
      <div className="max-w-[1440px] mx-auto px-4 md:px-6 xl:px-8 py-4">
        <div className="lg:flex lg:gap-4">
          {/* Desktop: sticky category sidebar */}
          <aside className="hidden lg:block w-[230px] shrink-0 relative z-10">
            <div className="sticky top-4">
              <CategorySidebar categories={sidebarCategories} />
            </div>
          </aside>

          {/* Content column */}
          <div className="flex-1 min-w-0">
            {/* Hero Banner Carousel */}
            <HeroSection />

            {/* Mobile: Category grid (hidden on lg+ where sidebar shows) */}
            <CategoryGridMobile categories={sidebarCategories} />

            {/* Trust Badges */}
            <TrustBadgeRow />

            {/* AI Recommendations: personalized for logged-in, trending for guest */}
            <Suspense fallback={<SectionSkeleton />}>
              <TrendingProducts limit={8} usePersonalized />
            </Suspense>

            {/* Recently viewed — localStorage based, renders null when empty */}
            <Suspense fallback={null}>
              <RecentlyViewed limit={12} />
            </Suspense>

            {/* Below-fold curated sections */}
            <Suspense fallback={<SectionSkeleton />}>
              <ProductSection
                title="Sản phẩm nổi bật"
                products={limitedFeatured}
                viewAllHref="/products?featured=true"
                isLoading={featuredLoading}
              />
            </Suspense>

            <Suspense fallback={<SectionSkeleton />}>
              <ProductSection
                title="Hàng mới về"
                products={limitedNewArrivals}
                viewAllHref="/products?sort=createdAt,desc"
                isLoading={newArrivalsLoading}
              />

              <ProductSection
                title="Bán chạy nhất"
                products={limitedBestSellers}
                viewAllHref="/products?sort=soldCount,desc"
                isLoading={bestSellersLoading}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </>
  );
}
