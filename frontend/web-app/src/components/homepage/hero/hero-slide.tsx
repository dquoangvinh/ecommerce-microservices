'use client';

import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface BannerImageProps {
  imageUrl: string;
  alt: string;
  link: string;
  priority?: boolean;
  className?: string;
}

/**
 * Single banner image with link — used inside BannerCarousel grid
 */
export function BannerImage({ imageUrl, alt, link, priority = false, className }: BannerImageProps) {
  return (
    <Link
      href={link}
      className={cn(
        'block rounded-lg overflow-hidden bg-gradient-to-br from-blue-50 to-slate-100 hover:opacity-95 transition-opacity',
        className
      )}
    >
      <div className="relative aspect-[16/9]">
        <Image
          src={imageUrl}
          alt={alt}
          fill
          className="object-cover"
          sizes="(max-width: 1024px) 50vw, 400px"
          priority={priority}
          quality={80}
        />
      </div>
    </Link>
  );
}
