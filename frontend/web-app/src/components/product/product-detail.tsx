'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  Star,
  Shield,
  ShieldCheck,
  RotateCcw,
  ZoomIn,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { getShimmerDataURL, RESPONSIVE_SIZES } from '@/components/ui/optimized-image';
import { ProductReviews } from './product-reviews';
import { VariantSelector } from './variant-selector';
import { PurchaseSidebar } from './purchase-sidebar';
import { useCart, createCartItem } from '@/hooks/use-cart';
import { useSession } from 'next-auth/react';
import { useTrackEvent } from '@/hooks/use-recommendations';
import { useProductStock } from '@/hooks/use-stock-check';
import {
  SimilarProducts,
  RecentlyViewed,
} from '@/components/recommendations';
import { toast } from 'sonner';
import type { Product, ProductVariant, Review } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn, formatCurrency } from '@/lib/utils';

interface ProductDetailProps {
  product: Product;
  reviews: Review[];
}

export function ProductDetail({ product, reviews }: ProductDetailProps) {
  const router = useRouter();

  // Variant state
  const hasVariants = (product.variantOptions?.length ?? 0) > 0;
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    hasVariants
      ? product.variants?.find((v) => v.isDefault) ?? product.variants?.[0] ?? null
      : null
  );
  const displayPrice = selectedVariant?.price ?? product.price;
  const displayCompareAtPrice = selectedVariant?.compareAtPrice ?? product.compareAtPrice;

  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [isZooming, setIsZooming] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const container = imageContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    container.style.setProperty('--zoom-x', `${x}%`);
    container.style.setProperty('--zoom-y', `${y}%`);
  }, []);

  const t = useTranslations('product');
  const { addItem } = useCart();
  const { status: sessionStatus } = useSession();
  const trackEvent = useTrackEvent();

  // Real-time stock from inventory-service
  const { availableQuantity, isAvailable, status, isLoading: stockLoading } = useProductStock(product.id);
  const isOutOfStock = status === 'out_of_stock';
  const maxQuantity = availableQuantity > 0 ? availableQuantity : 1;

  // Track product view — fires exactly once after session resolves.
  // Uses `sessionStatus` (not accessToken) to avoid double-fire and
  // duplicate VIEW on token refresh. tokenRef inside useTrackEvent
  // ensures mutationFn always reads the latest token.
  useEffect(() => {
    if (sessionStatus === 'loading') return;
    trackEvent.mutate({
      productId: product.id,
      eventType: 'VIEW',
    });
  }, [product.id, sessionStatus]);

  const handleAddToCart = async () => {
    if (!product || isOutOfStock) return;

    setIsAddingToCart(true);
    try {
      const cartItem = createCartItem(product, quantity);
      await addItem(cartItem);
      toast.success(t('addedToCart', { name: product.name }));
    } catch (err) {
      console.error('Failed to add to cart:', err);
      toast.error(t('addToCartFailed'));
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (!product || isOutOfStock) return;

    setIsBuyingNow(true);
    try {
      const cartItem = createCartItem(product, quantity);
      await addItem(cartItem);
      router.push('/checkout');
    } catch (err) {
      console.error('Failed to buy now:', err);
      toast.error(t('addToCartFailed'));
      setIsBuyingNow(false);
    }
  };

  // Only treat as a real discount when compare-at price is strictly higher
  // than the selling price. Equal or lower values are seed/data noise — showing
  // a strikethrough on them is a false discount (dark pattern) and runs afoul
  // of Vietnamese consumer-protection law (Luật BVQLNTD 2023, Điều 10) and
  // international standards (EU Omnibus 2022, FTC "fictitious former price").
  const hasRealDiscount =
    typeof displayCompareAtPrice === 'number' && displayCompareAtPrice > displayPrice;
  const discountPercentage = hasRealDiscount
    ? Math.round(((displayCompareAtPrice! - displayPrice) / displayCompareAtPrice!) * 100)
    : 0;

  const images = product.images?.length > 0
    ? product.images
    : [{ id: '0', url: '/images/placeholder.svg', sortOrder: 0, primary: true }];

  // Switch gallery image when variant changes (if variant has imageUrl)
  const handleVariantChange = useCallback(
    (variant: ProductVariant) => {
      setSelectedVariant(variant);
      if (variant.imageUrl && images.length > 0) {
        const matchIdx = images.findIndex((img) => img.url === variant.imageUrl);
        if (matchIdx >= 0) {
          setSelectedImage(matchIdx);
        }
      }
    },
    [images]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6">
      {/* Breadcrumb */}
      <Link
        href="/products"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4"
      >
        <ChevronLeft className="h-4 w-4 mr-1" />
        {t('backToProducts')}
      </Link>

      {/* Outer: Left content area + Right sticky sidebar */}
      <div className="flex flex-col xl:flex-row gap-4">
        {/* Left content area */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Col1 + Col2 row */}
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Column 1: Image Gallery */}
            <div className="w-full lg:w-[400px] shrink-0 lg:sticky lg:top-3 lg:self-start">
              <div className="bg-white rounded-lg p-4">
                {/* Main Image with Hover Zoom */}
                <div className="relative">
                  <div
                    ref={imageContainerRef}
                    className="relative aspect-square overflow-hidden rounded-lg bg-white cursor-zoom-in group"
                    onMouseEnter={() => setIsZooming(true)}
                    onMouseLeave={() => setIsZooming(false)}
                    onMouseMove={handleMouseMove}
                    onClick={() => setLightboxOpen(true)}
                  >
                    <Image
                      src={images[selectedImage]?.url || '/images/placeholder.svg'}
                      alt={images[selectedImage]?.altText || product.name}
                      fill
                      className={cn(
                        'object-contain transition-transform duration-150 ease-out',
                        isZooming && 'scale-[2.5]'
                      )}
                      style={isZooming ? { transformOrigin: 'var(--zoom-x) var(--zoom-y)' } : undefined}
                      sizes={RESPONSIVE_SIZES.productDetail}
                      placeholder="blur"
                      blurDataURL={getShimmerDataURL()}
                      priority
                    />
                    {discountPercentage > 0 && (
                      <Badge className="absolute top-4 left-4 z-10 bg-red-500 hover:bg-red-500 text-white pointer-events-none">
                        -{discountPercentage}%
                      </Badge>
                    )}
                    {isOutOfStock && (
                      <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 pointer-events-none">
                        <span className="text-white text-2xl font-bold">{t('outOfStock')}</span>
                      </div>
                    )}
                    {/* Zoom hint */}
                    <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      <ZoomIn className="h-3.5 w-3.5" />
                      {t('zoomHint')}
                    </div>
                  </div>

                  {/* Image counter (mobile) */}
                  {images.length > 1 && (
                    <div className="absolute bottom-3 left-3 z-10 rounded-full bg-black/50 px-3 py-1 text-xs text-white pointer-events-none sm:hidden">
                      {selectedImage + 1} / {images.length}
                    </div>
                  )}
                </div>

                {/* Thumbnail Row */}
                {images.length > 1 && (
                  <div className="mt-3 flex gap-2">
                    {images.map((image, index) => (
                      <button
                        key={image.id}
                        onClick={() => setSelectedImage(index)}
                        className={cn(
                          'relative aspect-square flex-1 overflow-hidden rounded-md border-2 bg-white transition-colors',
                          selectedImage === index
                            ? 'border-primary'
                            : 'border-transparent hover:border-muted-foreground/50'
                        )}
                      >
                        <Image
                          src={image.url}
                          alt={image.altText || `${product.name} ${index + 1}`}
                          fill
                          className="object-contain p-1"
                          sizes={RESPONSIVE_SIZES.thumbnail}
                          placeholder="blur"
                          blurDataURL={getShimmerDataURL(80, 80)}
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Lightbox */}
            <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
              <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 border-0 bg-black/95 [&>button]:text-white [&>button]:hover:text-white">
                <DialogTitle className="sr-only">{product.name}</DialogTitle>
                <div className="relative w-full h-[90vh] touch-pinch-zoom">
                  <Image
                    src={images[selectedImage]?.url || '/images/placeholder.svg'}
                    alt={images[selectedImage]?.altText || product.name}
                    fill
                    className="object-contain"
                    sizes="95vw"
                    priority
                  />
                </div>
                {images.length > 1 && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 bg-black/60 rounded-full px-4 py-2">
                    {images.map((image, index) => (
                      <button
                        key={image.id}
                        onClick={() => setSelectedImage(index)}
                        className={cn(
                          'relative h-12 w-12 shrink-0 overflow-hidden rounded-md border-2 transition-colors',
                          selectedImage === index
                            ? 'border-white'
                            : 'border-transparent hover:border-white/60'
                        )}
                      >
                        <Image
                          src={image.url}
                          alt={image.altText || `${product.name} ${index + 1}`}
                          fill
                          className="object-contain"
                          sizes="48px"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </DialogContent>
            </Dialog>

            {/* Column 2: Product Info */}
            <div className="flex-1 min-w-0 space-y-4">
              <div className="bg-white rounded-lg p-4 space-y-5">
                {/* Authenticity & Return Policy badges */}
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="gap-1 text-blue-600 border-blue-200 bg-blue-50">
                    <ShieldCheck className="h-3 w-3" />
                    {t('authenticBadge')}
                  </Badge>
                  <Badge variant="outline" className="gap-1 text-green-600 border-green-200 bg-green-50">
                    <RotateCcw className="h-3 w-3" />
                    {t('returnPolicyBadge')}
                  </Badge>
                </div>

                {/* Category */}
                {product.categories?.length > 0 && (
                  <Link
                    href={`/products?category=${product.categories[0].slug}`}
                    className="text-sm text-muted-foreground hover:text-primary"
                  >
                    {product.categories[0].name}
                  </Link>
                )}

                <h1 className="text-2xl font-bold">{product.name}</h1>

                {/* Rating & Sold */}
                <div className="flex items-center gap-3 flex-wrap">
                  {product.averageRating !== undefined && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-4 w-4 ${
                              i < Math.floor(product.averageRating!)
                                ? 'fill-yellow-400 text-yellow-400'
                                : 'text-muted-foreground'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-sm font-medium">{product.averageRating.toFixed(1)}</span>
                      <span className="text-sm text-muted-foreground">
                        ({product.reviewCount || 0})
                      </span>
                    </div>
                  )}
                  {product.soldCount !== undefined && product.soldCount > 0 && (
                    <>
                      <span className="text-muted-foreground/50">|</span>
                      <span className="text-sm text-muted-foreground">
                        {t('soldCount', { count: product.soldCount >= 1000 ? `${(product.soldCount / 1000).toFixed(1)}k` : product.soldCount })}
                      </span>
                    </>
                  )}
                </div>

                {/* Price */}
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-3xl font-bold text-red-500">
                    {formatCurrency(displayPrice, 'VND', 'vi-VN')}
                  </span>
                  {discountPercentage > 0 && (
                    <span className="text-sm font-medium text-red-500 bg-red-50 dark:bg-red-950/30 px-2 py-0.5 rounded">
                      -{discountPercentage}%
                    </span>
                  )}
                  {hasRealDiscount && (
                    <span className="text-base text-muted-foreground line-through">
                      {formatCurrency(displayCompareAtPrice!, 'VND', 'vi-VN')}
                    </span>
                  )}
                </div>

                {/* Short Description */}
                {product.shortDescription && (
                  <p className="text-sm text-muted-foreground">{product.shortDescription}</p>
                )}

                {/* Variant Selector */}
                {hasVariants && product.variantOptions && product.variants && (
                  <>
                    <Separator />
                    <VariantSelector
                      variantOptions={product.variantOptions}
                      variants={product.variants.filter((v) => v.active)}
                      selectedVariant={selectedVariant}
                      onVariantChange={handleVariantChange}
                    />
                  </>
                )}

                <Separator />

                {/* Features */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex flex-col items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Shield className="h-5 w-5 text-primary" />
                    <span className="text-center text-xs">{t('warranty')}</span>
                  </div>
                  <div className="flex flex-col items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <RotateCcw className="h-5 w-5 text-primary" />
                    <span className="text-center text-xs">{t('returns')}</span>
                  </div>
                </div>
              </div>

              {/* Similar Products */}
              <div className="bg-white rounded-lg p-4">
                <SimilarProducts productId={product.id} limit={8} />
              </div>

              {/* Product Description - Tiki style */}
              <div className="bg-white rounded-lg p-4">
                <h2 className="text-lg font-semibold mb-3">{t('description')}</h2>
                <div className="relative">
                  <div
                    className={cn(
                      'prose prose-sm max-w-none overflow-hidden transition-[max-height] duration-300',
                      !descExpanded && 'max-h-[400px]'
                    )}
                  >
                    <p className="whitespace-pre-line">{product.description || t('noDescription')}</p>
                  </div>
                  {!descExpanded && (
                    <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white to-transparent pointer-events-none" />
                  )}
                </div>
                <button
                  onClick={() => setDescExpanded(!descExpanded)}
                  className="mt-3 w-full text-center text-sm font-medium text-primary hover:text-primary/80 transition-colors py-2 border border-primary/20 rounded-md hover:bg-primary/5"
                >
                  {descExpanded ? t('seeLess') : t('seeMore')}
                </button>
              </div>
            </div>
          </div>

          {/* Reviews - spans Col1+Col2 width, Col3 stays sticky alongside */}
          <div className="bg-white rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4">Khách hàng đánh giá</h2>
            <ProductReviews
              productId={product.id}
              reviews={reviews}
              averageRating={product.averageRating}
              reviewCount={product.reviewCount}
            />
          </div>

        </div>

        {/* Column 3: Purchase Sidebar - sticky, scrolls alongside */}
        <div className="w-full xl:w-[360px] shrink-0 xl:sticky xl:top-3 xl:self-start">
          <div className="bg-white rounded-lg p-4">
            <PurchaseSidebar
              product={product}
              selectedVariant={selectedVariant}
              displayPrice={displayPrice}
              quantity={quantity}
              setQuantity={setQuantity}
              maxQuantity={maxQuantity}
              isOutOfStock={isOutOfStock}
              stockLoading={stockLoading}
              availableQuantity={availableQuantity}
              isAddingToCart={isAddingToCart}
              isBuyingNow={isBuyingNow}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
            />
          </div>
        </div>
      </div>

      {/* Recently Viewed - full width */}
      <div className="mt-6">
        <RecentlyViewed limit={12} />
      </div>
    </div>
  );
}
