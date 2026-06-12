'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface OptimizedImageProps extends Omit<ImageProps, 'onLoad' | 'onError'> {
  fallbackSrc?: string;
  showSkeleton?: boolean;
}

/**
 * Optimized Image component with:
 * - Blur placeholder during load
 * - Fallback image on error
 * - Skeleton loading state
 * - Proper lazy loading
 */
export function OptimizedImage({
  src,
  alt,
  fallbackSrc = '/images/placeholder.jpg',
  showSkeleton = true,
  className,
  ...props
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {/* Skeleton */}
      {showSkeleton && isLoading && (
        <div className="absolute inset-0 bg-muted animate-pulse" />
      )}

      <Image
        src={error ? fallbackSrc : src}
        alt={alt}
        className={cn(
          'transition-opacity duration-300',
          isLoading ? 'opacity-0' : 'opacity-100'
        )}
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setError(true);
          setIsLoading(false);
        }}
        loading="lazy"
        {...props}
      />
    </div>
  );
}

/**
 * Responsive image sizes for different breakpoints
 * Use with next/image's sizes prop
 */
export const imageSizes = {
  // Product card in grid
  productCard: '(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw',
  // Product card in carousel
  productCarousel:
    '(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 16vw',
  // Hero banner
  heroBanner: '100vw',
  // Side banner
  sideBanner: '(max-width: 1024px) 0vw, 320px',
  // Category icon
  categoryIcon: '48px',
  // Thumbnail
  thumbnail: '96px',
} as const;
