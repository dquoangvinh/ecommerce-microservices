'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@/components/ui/carousel';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface BannerData {
  id: string;
  imageUrl: string;
  link: string;
  alt: string;
}

interface BannerCarouselProps {
  banners: BannerData[];
  autoplayDelay?: number;
  className?: string;
}

/**
 * Tiki-style banner carousel
 * - 2 banners per slide (grid 2 columns)
 * - Auto-rotate with pause on hover
 * - Prev/next arrows + thin dot pagination
 */
export function BannerCarousel({
  banners,
  autoplayDelay = 5000,
  className,
}: BannerCarouselProps) {
  const [api, setApi] = React.useState<CarouselApi>();
  const [current, setCurrent] = React.useState(0);

  const autoplayPlugin = React.useRef(
    Autoplay({
      delay: autoplayDelay,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  // Group banners into pairs (2 per slide)
  const slides = React.useMemo(() => {
    const pairs: BannerData[][] = [];
    for (let i = 0; i < banners.length; i += 2) {
      pairs.push(banners.slice(i, i + 2));
    }
    return pairs;
  }, [banners]);

  const slideCount = slides.length;

  // Track current slide
  React.useEffect(() => {
    if (!api) return;

    setCurrent(api.selectedScrollSnap());
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on('select', onSelect);

    return () => {
      api.off('select', onSelect);
    };
  }, [api]);

  const scrollPrev = React.useCallback(() => api?.scrollPrev(), [api]);
  const scrollNext = React.useCallback(() => api?.scrollNext(), [api]);
  const goToSlide = React.useCallback(
    (index: number) => api?.scrollTo(index),
    [api]
  );

  if (banners.length === 0) return null;

  return (
    <div className={cn('relative group', className)}>
      <Carousel
        setApi={setApi}
        plugins={[autoplayPlugin.current]}
        opts={{
          loop: true,
          align: 'start',
        }}
        className="w-full"
      >
        <CarouselContent className="-ml-0">
          {slides.map((pair, slideIndex) => (
            <CarouselItem key={slideIndex} className="pl-0">
              <div
                className={cn(
                  'grid gap-3',
                  pair.length === 2 ? 'grid-cols-2' : 'grid-cols-1'
                )}
              >
                {pair.map((banner) => (
                  <Link
                    key={banner.id}
                    href={banner.link}
                    className="block rounded-lg overflow-hidden bg-gradient-to-br from-blue-50 to-slate-100"
                  >
                    <div className="relative aspect-[16/9]">
                      <Image
                        src={banner.imageUrl}
                        alt={banner.alt}
                        fill
                        className="object-cover"
                        sizes="(max-width: 1024px) 50vw, 400px"
                        priority={slideIndex === 0}
                        quality={80}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>

        {/* Prev/Next arrows — visible on hover */}
        <Button
          variant="ghost"
          size="icon"
          onClick={scrollPrev}
          className="absolute left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/80 hover:bg-white text-gray-700 shadow opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Banner trước"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={scrollNext}
          className="absolute right-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/80 hover:bg-white text-gray-700 shadow opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Banner tiếp theo"
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </Carousel>

      {/* Tiki-style dot pagination — thin bars */}
      {slideCount > 1 && (
        <div className="flex justify-center items-center gap-1 mt-2">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className={cn(
                'h-[2px] rounded-full transition-all duration-300',
                index === current
                  ? 'w-6 bg-[#0A68FF]'
                  : 'w-4 bg-black/5 hover:bg-black/10'
              )}
              aria-label={`Đi đến slide ${index + 1}`}
              aria-current={index === current ? 'true' : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
