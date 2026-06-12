'use client';

import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface SideBannerData {
  id: string;
  imageUrl: string;
  link: string;
  alt: string;
}

interface SideBannerProps {
  banner: SideBannerData;
  className?: string;
}

export function SideBanner({ banner, className }: SideBannerProps) {
  return (
    <Link
      href={banner.link}
      className={cn(
        'block relative rounded-xl overflow-hidden hover:opacity-90 transition-opacity',
        className
      )}
    >
      <Image
        src={banner.imageUrl}
        alt={banner.alt}
        fill
        className="object-cover"
        sizes="(min-width: 1280px) 280px, 240px"
        loading="lazy"
        quality={75}
      />
    </Link>
  );
}
