# Homepage Rebuild Plan - Shadcn/UI Components

> **Mục tiêu**: Đập đi xây lại homepage của client sử dụng các component chuẩn từ [Shadcn/UI](https://ui.shadcn.com/docs/components)
>
> **Tech Stack**: Next.js 15 (App Router) + TypeScript + Tailwind CSS + Shadcn/UI
>
> **Ngày tạo**: 25/01/2026

---

## Tổng quan Homepage hiện tại

| Section | Mô tả | Components hiện tại |
|---------|-------|---------------------|
| Hero Banner | Carousel banner chính + Category Sidebar | `HeroBannerCarousel`, `CategorySidebar` |
| Quick Links | Row các link nhanh | `QuickLinksRow` |
| Trust Badges | 6 badges cam kết (Chính hãng, Freeship...) | Custom divs với Lucide icons |
| Categories (Mobile) | Grid danh mục cho mobile | `CategoryGrid` |
| Flash Sale | Section khuyến mãi có countdown | `FlashSaleSection`, `CountdownTimer` |
| Featured Products | Sản phẩm nổi bật | `FeaturedProductsSection` |
| Category Sections | Sections theo danh mục (Điện thoại, Laptop) | `FeaturedProductsSection` |
| AI Recommendations | Gợi ý sản phẩm AI | `HomeRecommendations` |
| Newsletter | Form đăng ký nhận tin | `NewsletterSignup` |

---

## Shadcn/UI Components cần cài đặt thêm

| Component | Mục đích sử dụng | Lệnh cài đặt |
|-----------|------------------|--------------|
| **Carousel** | Hero banner, Product sliders | `pnpm dlx shadcn@latest add carousel` |
| **Hover Card** | Product hover preview | `pnpm dlx shadcn@latest add hover-card` |
| **Aspect Ratio** | Responsive images | `pnpm dlx shadcn@latest add aspect-ratio` |
| **Drawer** | Mobile category menu | `pnpm dlx shadcn@latest add drawer` |
| **Command** | Quick search | `pnpm dlx shadcn@latest add command` |
| **Breadcrumb** | Navigation path | `pnpm dlx shadcn@latest add breadcrumb` |

---

## Phase 1: Chuẩn bị & Cài đặt Components ✅ COMPLETED

### 1.1 Mục tiêu
- Cài đặt tất cả Shadcn/UI components cần thiết
- Setup cấu trúc thư mục mới
- Xóa các components cũ không còn sử dụng

### 1.2 Tasks

- [x] Cài đặt Carousel component từ Shadcn/UI
- [x] Cài đặt Hover Card component
- [x] Cài đặt Aspect Ratio component
- [x] Cài đặt Drawer component (cho mobile)
- [x] Cài đặt Command component (cho search)
- [x] Cài đặt Breadcrumb component
- [x] Tạo thư mục `components/homepage/` mới
- [x] Backup components cũ trong `components/home/`
- [x] Cài đặt embla-carousel-autoplay plugin

### 1.3 Cấu trúc thư mục mới

```
src/components/
├── homepage/                    # NEW - Homepage components
│   ├── hero/
│   │   ├── hero-carousel.tsx
│   │   ├── hero-slide.tsx
│   │   └── index.ts
│   ├── categories/
│   │   ├── category-sidebar.tsx
│   │   ├── category-grid.tsx
│   │   ├── category-card.tsx
│   │   └── index.ts
│   ├── products/
│   │   ├── product-carousel.tsx
│   │   ├── product-card.tsx
│   │   ├── product-hover-card.tsx
│   │   └── index.ts
│   ├── flash-sale/
│   │   ├── flash-sale-banner.tsx
│   │   ├── countdown-timer.tsx
│   │   └── index.ts
│   ├── trust-badges/
│   │   ├── trust-badge-row.tsx
│   │   ├── trust-badge-item.tsx
│   │   └── index.ts
│   ├── newsletter/
│   │   ├── newsletter-section.tsx
│   │   └── index.ts
│   └── index.ts                 # Re-export all
├── home/                        # OLD - Sẽ deprecate sau
└── ui/                          # Shadcn/UI components
```

---

## Phase 2: Hero Section ✅ COMPLETED

### 2.1 Mục tiêu
- Xây dựng Hero section với Carousel từ Shadcn/UI
- Tích hợp Embla Carousel plugins (Autoplay, Fade)
- Responsive layout với Category Sidebar

### 2.2 Components cần tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `HeroCarousel` | Carousel | Main banner carousel với autoplay | ✅ |
| `HeroSlide` | Card, Badge | Single slide với image + CTA | ✅ |
| `SideBanner` | Card, Badge, Button | Side promotional banner | ✅ |
| `HeroSkeleton` | Skeleton | Loading state | ✅ |
| `HeroSection` | Wrapper | Main section component | ✅ |
| `CategorySidebar` | Card, ScrollArea | Sidebar danh mục (desktop) | ✅ Phase 3 |
| `CategoryDrawer` | Drawer, ScrollArea | Mobile category menu | ✅ Phase 3 |

### 2.3 Tasks

- [x] Tạo `HeroCarousel` sử dụng Shadcn Carousel + Embla Autoplay plugin
- [x] Tạo `HeroSlide` với AspectRatio 2.5:1 cho banner
- [x] Tạo `SideBanner` component
- [x] Thêm dots/indicators cho carousel
- [x] Implement keyboard navigation (accessibility) - built-in Shadcn Carousel
- [x] Thêm skeleton loading state
- [x] Tạo `HeroSection` wrapper với Suspense
- [x] Refactor `CategorySidebar` dùng Card + ScrollArea (→ Phase 3 ✅)
- [x] Tạo `CategoryDrawer` cho mobile dùng Drawer component (→ Phase 3 ✅)

### 2.4 Layout Structure

```
Desktop (lg+):
┌──────────────────────────────────────────────────┐
│ ┌─────────────┐ ┌────────────────────────────┐   │
│ │  Category   │ │                            │   │
│ │  Sidebar    │ │     Hero Carousel          │   │
│ │  (fixed)    │ │     (AspectRatio 21:9)     │   │
│ │             │ │                            │   │
│ └─────────────┘ └────────────────────────────┘   │
└──────────────────────────────────────────────────┘

Mobile:
┌─────────────────────┐
│  Hero Carousel      │
│  (AspectRatio 16:9) │
└─────────────────────┘
┌─────────────────────┐
│  Category Drawer    │
│  (Swipe từ trái)    │
└─────────────────────┘
```

---

## Phase 3: Trust Badges, Quick Links & Categories ✅ COMPLETED

### 3.1 Mục tiêu
- Redesign Trust Badges với Card component
- Tạo Quick Links responsive
- Hoàn thiện CategorySidebar và CategoryDrawer (từ Phase 2)

### 3.2 Components đã tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `TrustBadgeRow` | Card | Container cho các badges với responsive grid | ✅ |
| `TrustBadgeItem` | HoverCard | Badge với hover effect hiển thị chi tiết | ✅ |
| `QuickLinksRow` | Carousel, Card | Horizontal scroll cho mobile, grid cho desktop | ✅ |
| `QuickLinkItem` | Badge, Link | Quick link item với icon và badge | ✅ |
| `CategorySidebar` | Card, ScrollArea | Desktop sidebar với flyout subcategories | ✅ |
| `CategoryDrawer` | Drawer, ScrollArea | Mobile drawer với navigation stack | ✅ |
| `category-data.ts` | - | Shared category data và types | ✅ |

### 3.3 Tasks

- [x] Tạo `TrustBadgeRow` với responsive grid (2 cols mobile, 6 cols desktop)
- [x] Tạo `TrustBadgeItem` với HoverCard để show thêm info
- [x] Tạo `QuickLinksRow` (Carousel cho mobile, Grid cho desktop)
- [x] Tạo `QuickLinkItem` với icon, label, và optional badge
- [x] Tạo `CategorySidebar` với flyout subcategory menus
- [x] Tạo `CategoryDrawer` với navigation stack pattern
- [x] Thêm subtle animations (hover effects)
- [x] Đảm bảo accessibility (aria-labels)

---

## Phase 4: Flash Sale Section ✅ COMPLETED

### 4.1 Mục tiêu
- Xây dựng Flash Sale section nổi bật
- Countdown timer chính xác
- Product carousel với urgency indicators

### 4.2 Components đã tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `CountdownTimer` | Custom | Đếm ngược DD:HH:MM:SS với 3 variants | ✅ |
| `FlashSaleProductCard` | Card, Badge, Progress | Card với discount badge, progress bar | ✅ |
| `FlashSaleCarousel` | Carousel | Responsive carousel (2-6 cols) | ✅ |
| `FlashSaleBanner` | Badge, Button | Header với gradient + countdown | ✅ |
| `FlashSaleSection` | Card | Main wrapper với demo data | ✅ |

### 4.3 Tasks

- [x] Tạo `CountdownTimer` với logic đếm ngược chính xác (3 variants: default, compact, large)
- [x] Tạo `FlashSaleBanner` với gradient background nổi bật (red-orange gradient)
- [x] Tạo `FlashSaleCarousel` với responsive items (2-6 columns based on breakpoint)
- [x] Tạo `FlashSaleProductCard` với:
  - Badge hiển thị % giảm giá
  - Progress bar "Đã bán X%"
  - Giá gốc gạch ngang + giá sale
- [x] Thêm animation pulse cho items sắp hết (urgency badges)
- [x] Handle edge case: Flash sale hết hạn (section hides when expired)
- [x] Tạo `FlashSaleSection` wrapper với demo data
- [x] Tạo `FlashSaleCarouselSkeleton` cho loading state

### 4.4 Visual Design

```
┌─────────────────────────────────────────────────────────┐
│  🔥 FLASH SALE                    ⏰ 02:15:30:45        │
│                                   Ngày : Giờ : Phút : Giây │
├─────────────────────────────────────────────────────────┤
│  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐           │
│  │-50% │  │-30% │  │-40% │  │-25% │  │-60% │    →      │
│  │ Img │  │ Img │  │ Img │  │ Img │  │ Img │           │
│  │     │  │     │  │     │  │     │  │     │           │
│  │Name │  │Name │  │Name │  │Name │  │Name │           │
│  │███░░│  │████░│  │██░░░│  │█████│  │█░░░░│           │
│  │Đã bán│ │Đã bán│ │Đã bán│ │Sắp hết│ │Mới  │           │
│  └─────┘  └─────┘  └─────┘  └─────┘  └─────┘           │
└─────────────────────────────────────────────────────────┘
```

---

## Phase 5: Product Sections ✅ COMPLETED

### 5.1 Mục tiêu
- Xây dựng reusable Product Carousel
- Product Card với hover preview
- Lazy loading images

### 5.2 Components đã tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `ProductCard` | Card, Badge, Button | Product item với rating, price, add to cart | ✅ |
| `ProductHoverCard` | HoverCard | Quick preview on hover với specs | ✅ |
| `ProductCarousel` | Carousel | Horizontal product list responsive | ✅ |
| `ProductSection` | Card | Section wrapper với title + "Xem tất cả" | ✅ |
| `ProductCardSkeleton` | Skeleton | Loading state cho single card | ✅ |
| `ProductGridSkeleton` | Skeleton | Loading state cho grid | ✅ |
| `ProductCarouselSkeleton` | Skeleton | Loading state cho carousel | ✅ |

### 5.3 Tasks

- [x] Tạo `ProductSection` với header (title + icon + "Xem tất cả" link)
- [x] Tạo `ProductCarousel` với:
  - Responsive items (2 mobile, 3 tablet, 4-6 desktop)
  - Previous/Next buttons
  - Touch/swipe support (Embla Carousel)
- [x] Tạo `ProductCard` với:
  - AspectRatio 1:1 cho image
  - Badge cho tags (New, Hot, Sale, Bestseller)
  - Star rating + review count
  - Price display (original + discounted)
  - Add to cart quick action
  - Quick action buttons (wishlist, quick view)
- [x] Tạo `ProductHoverCard` với:
  - Larger image preview
  - Quick specs (stock status, sold count)
  - Add to wishlist + Add to cart
- [x] Tạo Skeleton components (Card, Grid, Carousel)
- [x] Implement lazy loading với next/image
- [x] Demo products data

### 5.4 Responsive Breakpoints

| Breakpoint | Columns | Item Width |
|------------|---------|------------|
| Mobile (<640px) | 2 | 50% |
| Tablet (640-1024px) | 4 | 25% |
| Desktop (>1024px) | 5-6 | 16.67-20% |

---

## Phase 6: Category Grid (Mobile) ✅ COMPLETED

### 6.1 Mục tiêu
- Category grid cho mobile users
- Icon-based categories
- Smooth navigation

### 6.2 Components đã tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `CategoryCardMini` | Link | Card nhỏ với icon + label | ✅ |
| `CategoryGridMobile` | Card | Grid 4x2 (mobile only, lg:hidden) | ✅ |

### 6.3 Tasks

- [x] Tạo `CategoryGridMobile` với grid 4x2 (8 categories)
- [x] Tạo `CategoryCardMini` với icon + label + hover effect
- [x] Thêm "Xem tất cả" button
- [x] Chỉ hiển thị trên mobile (lg:hidden)
- [x] Custom icon colors cho mỗi category

---

## Phase 7: AI Recommendations ✅ COMPLETED

### 7.1 Mục tiêu
- Section gợi ý sản phẩm cá nhân hóa
- Dựa trên browsing history / purchase history

### 7.2 Components đã tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `RecommendationSection` | Card, Tabs | Container với 4 tabs + ProductCarousel | ✅ |

### 7.3 Tasks

- [x] Tạo `RecommendationSection` với Tabs:
  - "Dành cho bạn" (Sparkles icon)
  - "Đã xem gần đây" (Clock icon)
  - "Mua cùng nhau" (ShoppingBag icon)
  - "Xu hướng" (TrendingUp icon)
- [x] Reuse `ProductCarousel` cho mỗi tab
- [x] Xử lý trường hợp chưa có data (guest user) - hiển thị empty state
- [x] Skeleton loading cho từng tab
- [x] Demo data cho mỗi tab
- [x] Responsive tabs (collapsed labels on mobile)

---

## Phase 8: Newsletter Section ✅ COMPLETED

### 8.1 Mục tiêu
- CTA section cuối trang
- Form đăng ký email với validation

### 8.2 Components đã tạo

| Component | Shadcn/UI Base | Mô tả | Status |
|-----------|----------------|-------|--------|
| `NewsletterSection` | Card, Form, Input, Button | Full-width CTA với gradient | ✅ |

### 8.3 Tasks

- [x] Tạo `NewsletterSection` với:
  - Gradient background (primary color)
  - Heading + description
  - Email input với validation
  - Submit button với loading state
- [x] Integrate với React Hook Form + Zod
- [x] Handle success/error states (success animation, error message)
- [x] Add honeypot field (anti-spam)
- [x] Decorative elements (blur circles, pattern overlay)
- [x] Privacy note

---

## Phase 9: Performance & Accessibility ✅ COMPLETED

### 9.1 Mục tiêu
- Lighthouse score > 90
- WCAG 2.1 AA compliance
- Core Web Vitals optimization

### 9.2 Components/Utilities đã tạo

| Utility | File | Mô tả | Status |
|---------|------|-------|--------|
| `useReducedMotion` | hooks/use-reduced-motion.ts | Hook detect reduced motion preference | ✅ |
| `SkipLink` | utils/skip-link.tsx | Skip navigation for keyboard users | ✅ |
| `OptimizedImage` | utils/optimized-image.tsx | Image với skeleton, fallback, lazy loading | ✅ |
| `imageSizes` | utils/optimized-image.tsx | Responsive sizes presets | ✅ |
| `ProductJsonLd` | utils/product-json-ld.tsx | Schema.org Product structured data | ✅ |
| `ProductListJsonLd` | utils/product-json-ld.tsx | Schema.org ItemList structured data | ✅ |
| `MotionWrapper` | utils/motion-wrapper.tsx | Wrapper respects reduced motion | ✅ |
| `motionSafeClasses` | utils/motion-wrapper.tsx | CSS classes for safe animations | ✅ |

### 9.3 Tasks

**Performance:**
- [x] Implement lazy loading cho tất cả images (OptimizedImage component)
- [x] Use next/image với proper sizes/srcset (imageSizes presets)
- [x] Code splitting (components are 'use client' only when needed)
- [x] Tất cả components đã sử dụng next/image với lazy loading

**Accessibility:**
- [x] ARIA labels đã có trong tất cả interactive elements
- [x] Keyboard navigation support (Shadcn/UI built-in)
- [x] Skip link for keyboard users
- [x] Reduced motion support (useReducedMotion hook + motion-safe classes)
- [x] Semantic HTML với proper roles

**SEO:**
- [x] Semantic HTML structure (sections, articles, nav)
- [x] Structured data (JSON-LD) cho products
- [x] ProductJsonLd và ProductListJsonLd components

---

## Phase 10: Testing & QA ✅ COMPLETED

### 10.1 Mục tiêu
- Unit tests cho logic components
- Integration tests
- Visual regression tests
- Cross-browser testing

### 10.2 Test Files đã tạo

| Test File | Component | Coverage |
|-----------|-----------|----------|
| `test-utils.tsx` | Test utilities | Mock helpers, product factories |
| `countdown-timer.test.tsx` | CountdownTimer | Render, update, expire, accessibility |
| `product-card.test.tsx` | ProductCard | Display, interactions, badges, links |
| `newsletter-section.test.tsx` | NewsletterSection | Validation, submit, honeypot, success |

### 10.3 Tasks

- [x] Unit tests với Jest + React Testing Library
- [x] Test countdown timer logic (10 test cases)
- [x] Test ProductCard interactions (15 test cases)
- [x] Test NewsletterSection form validation (12 test cases)
- [x] Test honeypot anti-spam
- [x] Test accessibility attributes
- [x] Create test utilities và mock helpers

---

## Phase 11: Integration & Deployment ✅ COMPLETED

### 11.1 Mục tiêu
- Tích hợp với backend APIs
- A/B testing setup
- Production deployment

### 11.2 Components/Hooks đã tạo

| Component/Hook | File | Mô tả | Status |
|----------------|------|-------|--------|
| `Homepage` | homepage.tsx | Main component tích hợp tất cả sections | ✅ |
| `HomepageErrorBoundary` | homepage-error-boundary.tsx | Error boundary cho toàn trang | ✅ |
| `SectionErrorBoundary` | homepage-error-boundary.tsx | Error boundary cho từng section | ✅ |
| `useHomepageData` | api/use-homepage-data.ts | Hook fetch tất cả data | ✅ |
| `useFlashSale` | api/use-homepage-data.ts | Hook fetch flash sale | ✅ |
| `useFeaturedProducts` | api/use-homepage-data.ts | Hook fetch featured products | ✅ |
| `useNewArrivals` | api/use-homepage-data.ts | Hook fetch new arrivals | ✅ |
| `useBestSellers` | api/use-homepage-data.ts | Hook fetch best sellers | ✅ |
| `useRecommendations` | api/use-homepage-data.ts | Hook fetch recommendations | ✅ |
| `subscribeToNewsletter` | api/use-homepage-data.ts | Function subscribe email | ✅ |
| `addToCart` | api/use-homepage-data.ts | Function add to cart | ✅ |
| `addToWishlist` | api/use-homepage-data.ts | Function add to wishlist | ✅ |

### 11.3 Tasks

- [x] Tạo React Query hooks cho tất cả APIs
- [x] Tạo `Homepage` component tích hợp tất cả sections
- [x] Setup error boundaries (HomepageErrorBoundary, SectionErrorBoundary)
- [x] Handler functions (addToCart, addToWishlist, subscribeToNewsletter)
- [x] Export tất cả từ index.ts
- [ ] Deploy to staging environment (pending backend)
- [ ] QA testing on staging (pending backend)
- [ ] Production deployment (pending backend)
- [ ] Monitor performance metrics (pending backend)

---

## Timeline ước tính

| Phase | Thời gian | Dependencies |
|-------|-----------|--------------|
| Phase 1: Chuẩn bị | 0.5 ngày | - |
| Phase 2: Hero Section | 1 ngày | Phase 1 |
| Phase 3: Trust Badges | 0.5 ngày | Phase 1 |
| Phase 4: Flash Sale | 1 ngày | Phase 1 |
| Phase 5: Product Sections | 1.5 ngày | Phase 1 |
| Phase 6: Category Grid | 0.5 ngày | Phase 1 |
| Phase 7: AI Recommendations | 0.5 ngày | Phase 5 |
| Phase 8: Newsletter | 0.5 ngày | Phase 1 |
| Phase 9: Performance & A11y | 1 ngày | Phase 2-8 |
| Phase 10: Testing | 1 ngày | Phase 9 |
| Phase 11: Integration | 1 ngày | Phase 10 |

**Tổng thời gian ước tính: 9 ngày**

---

## Checklist tổng hợp

### Components Shadcn/UI sử dụng

- [x] Button
- [x] Card
- [x] Badge
- [x] Skeleton
- [x] Separator
- [x] ScrollArea
- [x] NavigationMenu
- [x] Tabs
- [x] Form
- [x] Input
- [x] Sonner (Toast)
- [ ] Carousel (cần cài)
- [ ] HoverCard (cần cài)
- [ ] AspectRatio (cần cài)
- [ ] Drawer (cần cài)
- [ ] Command (cần cài)
- [ ] Breadcrumb (cần cài)
- [ ] Progress

### Plugins bổ sung

- [ ] embla-carousel-autoplay
- [ ] embla-carousel-fade (optional)

---

## Notes

- Tất cả components phải là **Server Components** mặc định, chỉ dùng `'use client'` khi cần interactivity
- Sử dụng **React Server Components** cho data fetching
- Mọi text phải support **i18n** (chuẩn bị cho đa ngôn ngữ)
- Components phải có **TypeScript types** đầy đủ
- Follow **Atomic Design** pattern (atoms → molecules → organisms)

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 25/01/2026 | Initial plan |
