'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import Image, { ImageProps } from 'next/image';
import { cn } from '@/lib/utils';

/**
 * Shimmer placeholder SVG for loading state
 */
const shimmer = (w: number, h: number) => `
<svg width="${w}" height="${h}" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <linearGradient id="g">
      <stop stop-color="#f6f7f8" offset="20%" />
      <stop stop-color="#edeef1" offset="50%" />
      <stop stop-color="#f6f7f8" offset="70%" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#f6f7f8" />
  <rect id="r" width="${w}" height="${h}" fill="url(#g)" />
  <animate xlink:href="#r" attributeName="x" from="-${w}" to="${w}" dur="1s" repeatCount="indefinite"  />
</svg>`;

/**
 * Convert string to base64
 */
const toBase64 = (str: string) =>
  typeof window === 'undefined'
    ? Buffer.from(str).toString('base64')
    : window.btoa(str);

/**
 * Generate blur placeholder data URL
 */
export const getBlurDataURL = (width = 100, height = 100): `data:image/${string}` =>
  `data:image/svg+xml;base64,${toBase64(shimmer(width, height))}`;

/**
 * Solid color placeholder
 */
export const getSolidPlaceholder = (color = '#f3f4f6'): `data:image/${string}` =>
  `data:image/svg+xml;base64,${toBase64(
    `<svg width="1" height="1" xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="${color}"/></svg>`
  )}`;

/**
 * Default placeholder image path
 */
const DEFAULT_PLACEHOLDER = '/images/placeholder-product.png';

/**
 * Responsive sizes for checkout product images
 */
export const CHECKOUT_IMAGE_SIZES = {
  /** Cart item thumbnail - 80x80 */
  cartThumbnail: {
    width: 80,
    height: 80,
    sizes: '80px',
  },
  /** Cart item - 100x100 */
  cartItem: {
    width: 100,
    height: 100,
    sizes: '100px',
  },
  /** Order summary - 64x64 */
  orderSummary: {
    width: 64,
    height: 64,
    sizes: '64px',
  },
  /** Mini cart - 48x48 */
  miniCart: {
    width: 48,
    height: 48,
    sizes: '48px',
  },
  /** Order review - 120x120 */
  orderReview: {
    width: 120,
    height: 120,
    sizes: '120px',
  },
} as const;

export type CheckoutImageSize = keyof typeof CHECKOUT_IMAGE_SIZES;

/**
 * Props for OptimizedProductImage component
 */
export interface OptimizedProductImageProps extends Omit<ImageProps, 'placeholder' | 'blurDataURL' | 'width' | 'height' | 'sizes'> {
  /** Product name for alt text */
  productName?: string;
  /** Predefined size preset */
  preset?: CheckoutImageSize;
  /** Custom width (overrides preset) */
  width?: number;
  /** Custom height (overrides preset) */
  height?: number;
  /** Custom sizes attribute (overrides preset) */
  sizes?: string;
  /** Fallback image URL */
  fallbackSrc?: string;
  /** Enable lazy loading (default: true for below fold) */
  lazy?: boolean;
  /** Show loading skeleton */
  showSkeleton?: boolean;
  /** Container class name */
  containerClassName?: string;
  /** Aspect ratio (e.g., "1/1", "4/3") */
  aspectRatio?: string;
  /** Priority image (above the fold) */
  priority?: boolean;
}

/**
 * Optimized Product Image component for checkout flow
 *
 * Features:
 * - Next.js Image with automatic WebP optimization
 * - Blur placeholder while loading
 * - Lazy loading for below-fold images
 * - Fallback for broken images
 * - Proper sizing for checkout contexts
 *
 * @example
 * ```tsx
 * // Cart item thumbnail
 * <OptimizedProductImage
 *   src={product.image}
 *   productName={product.name}
 *   preset="cartItem"
 * />
 *
 * // Custom size
 * <OptimizedProductImage
 *   src={product.image}
 *   productName={product.name}
 *   width={150}
 *   height={150}
 * />
 * ```
 */
export function OptimizedProductImage({
  src,
  alt,
  productName,
  preset = 'cartItem',
  width: customWidth,
  height: customHeight,
  sizes: customSizes,
  fallbackSrc = DEFAULT_PLACEHOLDER,
  lazy = true,
  showSkeleton = true,
  containerClassName,
  aspectRatio,
  priority = false,
  className,
  onError,
  onLoad,
  ...props
}: OptimizedProductImageProps) {
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  // Get dimensions from preset or custom values
  const presetConfig = CHECKOUT_IMAGE_SIZES[preset];
  const width = customWidth ?? presetConfig.width;
  const height = customHeight ?? presetConfig.height;
  const sizes = customSizes ?? presetConfig.sizes;

  // Generate alt text
  const imageAlt = alt || (productName ? `Hinh anh ${productName}` : 'Hinh anh san pham');

  // Handle image error
  const handleError = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      if (!hasError) {
        setHasError(true);
        setImgSrc(fallbackSrc);
      }
      onError?.(e);
    },
    [fallbackSrc, hasError, onError]
  );

  // Handle image load
  const handleLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      setIsLoading(false);
      onLoad?.(e);
    },
    [onLoad]
  );

  // Update src when prop changes
  useEffect(() => {
    if (src && src !== imgSrc && !hasError) {
      setImgSrc(src);
      setIsLoading(true);
    }
  }, [src, imgSrc, hasError]);

  // Intersection observer for lazy loading visibility tracking
  useEffect(() => {
    if (!lazy || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Image is in viewport, could trigger additional actions
          }
        });
      },
      { rootMargin: '100px' }
    );

    if (imageRef.current) {
      observer.observe(imageRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [lazy]);

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-muted rounded-md',
        aspectRatio && `aspect-[${aspectRatio}]`,
        containerClassName
      )}
      style={{
        width: width,
        height: height,
      }}
    >
      <Image
        ref={imageRef as React.Ref<HTMLImageElement>}
        src={imgSrc}
        alt={imageAlt}
        width={width}
        height={height}
        sizes={sizes}
        placeholder="blur"
        blurDataURL={getBlurDataURL(width, height)}
        loading={priority ? undefined : (lazy ? 'lazy' : 'eager')}
        priority={priority}
        className={cn(
          'object-cover transition-opacity duration-300',
          isLoading ? 'opacity-0' : 'opacity-100',
          className
        )}
        onLoad={handleLoad}
        onError={handleError}
        {...props}
      />

      {/* Loading skeleton overlay */}
      {showSkeleton && isLoading && (
        <div
          className="absolute inset-0 animate-pulse bg-muted"
          aria-hidden="true"
        />
      )}

      {/* Error state with icon */}
      {hasError && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-muted"
          aria-label="Khong the tai hinh anh"
        >
          <svg
            className="w-8 h-8 text-muted-foreground"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

/**
 * Cart item image with appropriate sizing
 */
export function CartItemImage(props: Omit<OptimizedProductImageProps, 'preset'>) {
  return <OptimizedProductImage preset="cartItem" {...props} />;
}

/**
 * Mini cart thumbnail image
 */
export function MiniCartImage(props: Omit<OptimizedProductImageProps, 'preset'>) {
  return <OptimizedProductImage preset="miniCart" {...props} />;
}

/**
 * Order summary item image
 */
export function OrderSummaryImage(props: Omit<OptimizedProductImageProps, 'preset'>) {
  return <OptimizedProductImage preset="orderSummary" {...props} />;
}

/**
 * Order review item image (larger)
 */
export function OrderReviewImage(props: Omit<OptimizedProductImageProps, 'preset'>) {
  return <OptimizedProductImage preset="orderReview" {...props} />;
}

/**
 * Skeleton placeholder for product images
 */
export function ProductImageSkeleton({
  preset = 'cartItem',
  width: customWidth,
  height: customHeight,
  className,
}: {
  preset?: CheckoutImageSize;
  width?: number;
  height?: number;
  className?: string;
}) {
  const presetConfig = CHECKOUT_IMAGE_SIZES[preset];
  const width = customWidth ?? presetConfig.width;
  const height = customHeight ?? presetConfig.height;

  return (
    <div
      className={cn('animate-pulse bg-muted rounded-md', className)}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

/**
 * Image grid for showing multiple product images
 */
export function ProductImageGrid({
  images,
  maxDisplay = 4,
  preset = 'miniCart',
  className,
}: {
  images: Array<{ src: string; alt?: string; productName?: string }>;
  maxDisplay?: number;
  preset?: CheckoutImageSize;
  className?: string;
}) {
  const displayImages = images.slice(0, maxDisplay);
  const remainingCount = images.length - maxDisplay;

  return (
    <div className={cn('flex flex-wrap gap-1', className)}>
      {displayImages.map((image, index) => (
        <OptimizedProductImage
          key={index}
          src={image.src}
          alt={image.alt}
          productName={image.productName}
          preset={preset}
          lazy={index > 1} // Lazy load after first 2 images
        />
      ))}
      {remainingCount > 0 && (
        <div
          className={cn(
            'flex items-center justify-center bg-muted rounded-md text-sm font-medium text-muted-foreground',
          )}
          style={{
            width: CHECKOUT_IMAGE_SIZES[preset].width,
            height: CHECKOUT_IMAGE_SIZES[preset].height,
          }}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  );
}

/**
 * Hook to preload product images
 */
export function usePreloadProductImages(imageSrcs: string[]) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const preloadedImages: HTMLImageElement[] = [];

    imageSrcs.forEach((src) => {
      if (src) {
        const img = new window.Image();
        img.src = src;
        preloadedImages.push(img);
      }
    });

    return () => {
      // Cleanup - browser will garbage collect the images
      preloadedImages.length = 0;
    };
  }, [imageSrcs]);
}
