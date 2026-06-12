'use client';

import {
  Zap,
  Ticket,
  Truck,
  Sparkles,
  TrendingUp,
  Tag,
  Gift,
  Percent,
  Clock,
  Star,
} from 'lucide-react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from '@/components/ui/carousel';
import { QuickLinkItem, type QuickLinkData } from './quick-link-item';
import { cn } from '@/lib/utils';

// Default quick links
const defaultQuickLinks: QuickLinkData[] = [
  {
    id: 'flash-sale',
    label: 'Flash Sale',
    icon: Zap,
    href: '/flash-sale',
    iconBgColor: 'bg-red-100',
    iconColor: 'text-red-500',
    badge: 'HOT',
  },
  {
    id: 'coupon',
    label: 'Mã giảm giá',
    icon: Ticket,
    href: '/coupons',
    iconBgColor: 'bg-orange-100',
    iconColor: 'text-orange-500',
  },
  {
    id: 'freeship',
    label: 'Freeship',
    icon: Truck,
    href: '/promotions?type=freeship',
    iconBgColor: 'bg-blue-100',
    iconColor: 'text-blue-500',
  },
  {
    id: 'new-arrivals',
    label: 'Hàng mới về',
    icon: Sparkles,
    href: '/products?sort=createdAt,desc',
    iconBgColor: 'bg-purple-100',
    iconColor: 'text-purple-500',
    badge: 'NEW',
  },
  {
    id: 'best-sellers',
    label: 'Bán chạy',
    icon: TrendingUp,
    href: '/products?sort=soldCount,desc',
    iconBgColor: 'bg-green-100',
    iconColor: 'text-green-500',
  },
  {
    id: 'clearance',
    label: 'Thanh lý',
    icon: Tag,
    href: '/promotions?type=clearance',
    iconBgColor: 'bg-pink-100',
    iconColor: 'text-pink-500',
    badge: '-70%',
  },
  {
    id: 'deals',
    label: 'Deal HOT',
    icon: Percent,
    href: '/deals',
    iconBgColor: 'bg-amber-100',
    iconColor: 'text-amber-500',
  },
  {
    id: 'gifts',
    label: 'Quà tặng',
    icon: Gift,
    href: '/promotions?type=gift',
    iconBgColor: 'bg-teal-100',
    iconColor: 'text-teal-500',
  },
  {
    id: 'flash-deals',
    label: 'Deal giờ vàng',
    icon: Clock,
    href: '/flash-sale?type=golden-hour',
    iconBgColor: 'bg-yellow-100',
    iconColor: 'text-yellow-600',
  },
  {
    id: 'top-rated',
    label: 'Đánh giá cao',
    icon: Star,
    href: '/products?sort=rating,desc',
    iconBgColor: 'bg-indigo-100',
    iconColor: 'text-indigo-500',
  },
];

interface QuickLinksRowProps {
  links?: QuickLinkData[];
  className?: string;
}

export function QuickLinksRow({
  links = defaultQuickLinks,
  className,
}: QuickLinksRowProps) {
  return (
    <section className={cn('py-4', className)} aria-label="Quick links">
      <div className="container mx-auto px-4 md:px-6 xl:px-8">
        {/* Mobile: Carousel for horizontal scroll */}
        <div className="lg:hidden">
          <Carousel
            opts={{
              align: 'start',
              dragFree: true,
            }}
            className="w-full"
          >
            <CarouselContent className="-ml-2">
              {links.map((item) => (
                <CarouselItem key={item.id} className="basis-auto pl-2">
                  <QuickLinkItem item={item} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        </div>

        {/* Desktop: Grid layout in Card */}
        <div className="hidden lg:block">
          <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
            <div className={cn("px-6", "p-4")}>
              <div className="grid grid-cols-10 gap-2">
                {links.map((item) => (
                  <QuickLinkItem key={item.id} item={item} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Export default links for external use
export { defaultQuickLinks };
