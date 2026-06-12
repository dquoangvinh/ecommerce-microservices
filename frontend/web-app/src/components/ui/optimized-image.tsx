'use client';

import { useState, useCallback } from 'react';
import Image, { ImageProps } from 'next/image';
import { cn } from '@/lib/utils';

// Shimmer placeholder SVG as base64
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

const toBase64 = (str: string) =>
  typeof window === 'undefined'
    ? Buffer.from(str).toString('base64')
    : window.btoa(str);

// Generate shimmer blur data URL
export const getShimmerDataURL = (width = 700, height = 475): `data:image/${string}` =>
  `data:image/svg+xml;base64,${toBase64(shimmer(width, height))}`;

// Solid color placeholder
export const getSolidColorDataURL = (color = '#f3f4f6'): `data:image/${string}` =>
  `data:image/svg+xml;base64,${toBase64(
    `<svg width="1" height="1" xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="${color}"/></svg>`
  )}`;

interface OptimizedImageProps extends Omit<ImageProps, 'placeholder' | 'blurDataURL'> {
  placeholderType?: 'shimmer' | 'blur' | 'color' | 'none';
  placeholderColor?: string;
  fallbackSrc?: string;
  containerClassName?: string;
}

export function OptimizedImage({
  src,
  alt,
  className,
  containerClassName,
  placeholderType = 'shimmer',
  placeholderColor = '#f3f4f6',
  fallbackSrc = '/images/placeholder.svg',
  onError,
  ...props
}: OptimizedImageProps) {
  const [imgSrc, setImgSrc] = useState(src);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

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

  const handleLoad = useCallback(() => {
    setIsLoading(false);
  }, []);

  // Determine placeholder props
  const placeholderProps =
    placeholderType === 'none'
      ? {}
      : {
          placeholder: 'blur' as const,
          blurDataURL:
            placeholderType === 'color'
              ? getSolidColorDataURL(placeholderColor)
              : getShimmerDataURL(),
        };

  return (
    <div className={cn('relative overflow-hidden', containerClassName)}>
      <Image
        {...props}
        {...placeholderProps}
        src={imgSrc}
        alt={alt}
        className={cn(
          'transition-opacity duration-300',
          isLoading ? 'opacity-0' : 'opacity-100',
          className
        )}
        onLoad={handleLoad}
        onError={handleError}
      />
      {isLoading && placeholderType !== 'none' && (
        <div
          className="absolute inset-0 animate-pulse bg-muted"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

// Pre-defined responsive sizes for common use cases
export const RESPONSIVE_SIZES = {
  // Full width on mobile, half on tablet, quarter on desktop
  productCard: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw',
  // Full width on mobile, half on larger screens
  productDetail: '(max-width: 1024px) 100vw, 50vw',
  // Small thumbnails
  thumbnail: '80px',
  // Hero/banner images
  hero: '100vw',
  // Category cards
  category: '(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 25vw',
} as const;
