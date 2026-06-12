'use client';

import { Suspense } from 'react';
import { BannerCarousel, type BannerData } from './hero-carousel';
import { HeroSkeleton } from './hero-skeleton';
import { cn } from '@/lib/utils';

// Default banners — hardcoded for thesis demo
const defaultBanners: BannerData[] = [
  {
    id: 'b1',
    imageUrl: '/images/banners/techhub_1.png',
    link: '/products?featured=true',
    alt: 'TechHub Mega Sale 2026 - Giảm sốc đến 50%',
  },
  {
    id: 'b2',
    imageUrl: '/images/banners/techhub_2.png',
    link: '/products',
    alt: 'TechHub - Nâng cấp thế giới số của bạn',
  },
  {
    id: 'b3',
    imageUrl: '/images/banners/techhub_3.png',
    link: '/products?category=laptop-pc',
    alt: 'TechHub - Đổi Laptop Cũ Lấy Laptop Mới',
  },
  {
    id: 'b4',
    imageUrl: '/images/banners/techhub_4.png',
    link: '/products?featured=true',
    alt: 'TechHub Siêu Sale Công Nghệ 2026 - Giảm đến 45%',
  },
  {
    id: 'b5',
    imageUrl: '/images/banners/techhub_5.png',
    link: '/products?category=laptop-pc',
    alt: 'TechHub Back To Uni 2026 - Sắm đồ công nghệ trở lại trường',
  },
  {
    id: 'b6',
    imageUrl: '/images/banners/techhub_6.png',
    link: '/products',
    alt: 'Tốt nghiệp IT - Quà mới đã sẵn sàng',
  },
  {
    id: 'b7',
    imageUrl: '/images/banners/techhub_7.png',
    link: '/products',
    alt: 'TechHub - Công nghệ dẫn đầu tương lai',
  },
  {
    id: 'b8',
    imageUrl: '/images/banners/techhub_8.png',
    link: '/products?category=laptop-pc',
    alt: 'TechHub - Công nghệ xịn, giá sinh viên',
  },
];

interface HeroSectionProps {
  banners?: BannerData[];
  autoplayDelay?: number;
  className?: string;
}

export function HeroSection({
  banners = defaultBanners,
  autoplayDelay = 5000,
  className,
}: HeroSectionProps) {
  return (
    <section aria-label="Banner khuyến mãi" role="region" className={cn('w-full', className)}>
      <Suspense fallback={<HeroSkeleton />}>
        <BannerCarousel banners={banners} autoplayDelay={autoplayDelay} />
      </Suspense>
    </section>
  );
}

// Re-export types for convenience
export type { BannerData };
