/**
 * Homepage Components
 *
 * New homepage components built with Shadcn/UI
 * Following Atomic Design pattern
 *
 * @see HOMEPAGE-REBUILD-PHASES.md for implementation plan
 */

// Hero Section — Tiki-style banner carousel
export {
  HeroSection,
  BannerCarousel,
  BannerImage,
  HeroSkeleton,
  type BannerData,
  type BannerImageProps,
} from './hero';

// Trust Badges - Phase 3 ✅
export {
  TrustBadgeRow,
  TrustBadgeItem,
  defaultBadges,
  type TrustBadgeData,
} from './trust-badges';

// Quick Links - Phase 3 ✅
export {
  QuickLinksRow,
  QuickLinkItem,
  defaultQuickLinks,
  type QuickLinkData,
} from './quick-links';

// Categories - Phase 3 ✅ + Phase 6 (Mobile Grid)
export {
  CategorySidebar,
  CategoryDrawer,
  defaultCategories,
  type CategoryItem,
  type SubCategory,
  // Phase 6: Mobile Category Grid
  CategoryCardMini,
  CategoryGridMobile,
  type CategoryMiniData,
} from './categories';

// Products - Phase 5 ✅
export {
  ProductCard,
  ProductCardSkeleton,
  ProductCarouselSkeleton,
  ProductGridSkeleton,
  ProductSection,
  demoProducts,
  type ProductData,
} from './products';

// Newsletter - Phase 8 ✅
export { NewsletterSection } from './newsletter';

// Utils - Phase 9 (Performance & Accessibility) ✅
export {
  SkipLink,
  ProductJsonLd,
  ProductListJsonLd,
  OptimizedImage,
  imageSizes,
  MotionWrapper,
  motionSafeClasses,
  transitionClasses,
} from './utils';

// Homepage - Phase 11 (Integration) ✅
export { Homepage } from './homepage';
export {
  HomepageErrorBoundary,
  SectionErrorBoundary,
} from './homepage-error-boundary';

// API Hooks - Phase 11 ✅
export {
  useHomepageData,
  useFeaturedProducts,
  useNewArrivals,
  useBestSellers,
  useRecommendations,
  useCategories,
  subscribeToNewsletter,
} from './api';
