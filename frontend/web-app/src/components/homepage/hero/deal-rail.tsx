'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import AutoScroll from 'embla-carousel-auto-scroll';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@/components/ui/carousel';
import { cn, formatCurrency } from '@/lib/utils';

// ── Types ──────────────────────────────────────────────────────────────

export interface DealCardData {
  id: string;
  title: string;
  imageUrl: string;
  price: number;
  originalPrice?: number;
  discount?: string;
  link: string;
}

// ── Deal Card (compact product card) ───────────────────────────────────

function DealCard({ deal }: { deal: DealCardData }) {
  return (
    <Link
      href={deal.link}
      className="group flex flex-col h-full rounded-xl overflow-hidden bg-card border hover:shadow-md transition-shadow"
    >
      <div className="relative flex-1 min-h-0">
        <Image
          src={deal.imageUrl}
          alt={deal.title}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-300"
          sizes="140px"
          loading="lazy"
          quality={60}
        />
        {deal.discount && (
          <span className="absolute top-1.5 left-1.5 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            {deal.discount}
          </span>
        )}
      </div>
      <div className="p-2 shrink-0">
        <p className="text-xs font-medium line-clamp-1 text-foreground">{deal.title}</p>
        <div className="flex items-baseline gap-1 mt-0.5">
          <span className="text-xs font-bold text-red-500">
            {formatCurrency(deal.price, 'VND', 'vi-VN')}
          </span>
        </div>
        {deal.originalPrice && deal.originalPrice > deal.price && (
          <span className="text-[10px] text-muted-foreground line-through">
            {formatCurrency(deal.originalPrice, 'VND', 'vi-VN')}
          </span>
        )}
      </div>
    </Link>
  );
}

// ── Scale + Opacity tween helper ───────────────────────────────────────

function useDealTween(api: CarouselApi | undefined) {
  const tweenSlides = React.useCallback(
    (emblaApi: NonNullable<CarouselApi>, eventName?: string) => {
      const engine = emblaApi.internalEngine();
      const scrollProgress = emblaApi.scrollProgress();
      const slidesInView = emblaApi.slidesInView();
      const isScrollEvent = eventName === 'scroll';

      emblaApi.scrollSnapList().forEach((scrollSnap, snapIndex) => {
        let diffToTarget = scrollSnap - scrollProgress;
        const slidesInSnap = engine.slideRegistry[snapIndex];

        slidesInSnap.forEach((slideIndex) => {
          if (isScrollEvent && !slidesInView.includes(slideIndex)) return;

          if (engine.options.loop) {
            engine.slideLooper.loopPoints.forEach((loopItem) => {
              const target = loopItem.target();
              if (slideIndex === loopItem.index && target !== 0) {
                const sign = Math.sign(target);
                if (sign === -1) diffToTarget = scrollSnap - (1 + scrollProgress);
                if (sign === 1) diffToTarget = scrollSnap + (1 - scrollProgress);
              }
            });
          }

          const absDiff = Math.abs(diffToTarget);
          const scale = Math.max(0.92, 1 - absDiff * 0.3);
          const opacity = Math.max(0.5, 1 - absDiff * 2);

          const node = emblaApi.slideNodes()[slideIndex];
          if (node) {
            const inner = node.firstElementChild as HTMLElement;
            if (inner) {
              inner.style.transform = `scale(${scale})`;
              inner.style.opacity = String(opacity);
            }
          }
        });
      });
    },
    []
  );

  React.useEffect(() => {
    if (!api) return;
    tweenSlides(api);

    const onScroll = () => tweenSlides(api, 'scroll');
    const onReInit = () => tweenSlides(api);

    api.on('scroll', onScroll);
    api.on('reInit', onReInit);

    return () => {
      api.off('scroll', onScroll);
      api.off('reInit', onReInit);
    };
  }, [api, tweenSlides]);
}

// ── Vertical Deal Carousel (desktop side rail) ─────────────────────────

export function VerticalDealCarousel({
  deals,
  className,
}: {
  deals: DealCardData[];
  className?: string;
}) {
  const [api, setApi] = React.useState<CarouselApi>();
  useDealTween(api);

  // Height chain: parent [contain:size] wrapper stretches to hero height via flex stretch.
  // h-full propagates: Carousel → viewport (data-slot selector) → inner flex-col → basis-1/2.
  return (
    <Carousel
      setApi={setApi}
      orientation="vertical"
      opts={{ loop: true, align: 'start' }}
      plugins={[
        AutoScroll({ speed: 0.5, stopOnInteraction: false, stopOnMouseEnter: true }),
      ]}
      className={cn('h-full [&_[data-slot=carousel-content]]:h-full', className)}
    >
      <CarouselContent className="-mt-2 h-full">
        {deals.map((deal) => (
          <CarouselItem key={deal.id} className="pt-2 basis-1/2 overflow-hidden">
            <div className="will-change-transform h-full">
              <DealCard deal={deal} />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}

// ── Horizontal Deal Strip (mobile below hero) ──────────────────────────

export function HorizontalDealStrip({
  deals,
  className,
}: {
  deals: DealCardData[];
  className?: string;
}) {
  return (
    <Carousel
      opts={{ loop: true, align: 'start', dragFree: true }}
      plugins={[
        AutoScroll({ speed: 0.5, stopOnInteraction: false, stopOnMouseEnter: true }),
      ]}
      className={cn('w-full', className)}
    >
      <CarouselContent className="-ml-2">
        {deals.map((deal) => (
          <CarouselItem key={deal.id} className="pl-2 basis-1/3 sm:basis-1/4">
            <DealCard deal={deal} />
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
