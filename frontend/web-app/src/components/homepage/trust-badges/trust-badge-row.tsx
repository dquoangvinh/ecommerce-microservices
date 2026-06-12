'use client';

import AutoScroll from 'embla-carousel-auto-scroll';
import {
  ShieldCheck,
  Truck,
  RefreshCw,
  Award,
  Headphones,
  CreditCard,
} from 'lucide-react';

import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from '@/components/ui/carousel';
import { TrustBadgeItem, type TrustBadgeData } from './trust-badge-item';
import { cn } from '@/lib/utils';

// Default trust badges
const defaultBadges: TrustBadgeData[] = [
  {
    id: 'genuine',
    icon: ShieldCheck,
    title: 'Hàng chính hãng',
    description: '100% sản phẩm chính hãng',
    details: 'Cam kết 100% sản phẩm chính hãng. Hoàn tiền 200% nếu phát hiện hàng giả.',
  },
  {
    id: 'freeship',
    icon: Truck,
    title: 'Miễn phí vận chuyển',
    description: 'Freeship đơn từ 500K',
    details: 'Miễn phí vận chuyển cho tất cả đơn hàng từ 500.000đ. Áp dụng toàn quốc.',
  },
  {
    id: 'return',
    icon: RefreshCw,
    title: 'Đổi trả 30 ngày',
    description: 'Đổi trả miễn phí trong 30 ngày',
    details: 'Đổi trả miễn phí trong 30 ngày nếu sản phẩm lỗi hoặc không đúng mô tả.',
  },
  {
    id: 'warranty',
    icon: Award,
    title: 'Bảo hành 24 tháng',
    description: 'Bảo hành chính hãng 24 tháng',
    details: 'Bảo hành chính hãng lên đến 24 tháng. Hỗ trợ 1 đổi 1 trong 15 ngày đầu.',
  },
  {
    id: 'support',
    icon: Headphones,
    title: 'Hỗ trợ 24/7',
    description: 'Tổng đài hỗ trợ 24/7',
    details: 'Đội ngũ tư vấn viên hỗ trợ 24/7. Hotline: 1900-xxxx',
  },
  {
    id: 'payment',
    icon: CreditCard,
    title: 'Thanh toán an toàn',
    description: 'Bảo mật thanh toán 100%',
    details: 'Thanh toán an toàn với SSL 256-bit. Hỗ trợ nhiều phương thức thanh toán.',
  },
];

interface TrustBadgeRowProps {
  badges?: TrustBadgeData[];
  className?: string;
}

export function TrustBadgeRow({
  badges = defaultBadges,
  className,
}: TrustBadgeRowProps) {
  return (
    <section
      className={cn('', className)}
      aria-label="Cam kết của TechHub"
    >
      <div className="container mx-auto px-4 md:px-6 xl:px-8 py-6">
        {/* Desktop: grid */}
        <div className="hidden lg:block">
          <div
            className="grid grid-cols-6 gap-4"
            role="list"
          >
            {badges.map((badge) => (
              <TrustBadgeItem key={badge.id} badge={badge} />
            ))}
          </div>
        </div>

        {/* Mobile/Tablet: auto-scroll carousel */}
        <div className="lg:hidden">
          <Carousel
            opts={{
              loop: true,
              align: 'start',
              dragFree: true,
            }}
            plugins={[
              AutoScroll({
                speed: 0.5,
                stopOnInteraction: false,
                stopOnMouseEnter: true,
              }),
            ]}
            className="w-full"
          >
            <CarouselContent className="-ml-3">
              {badges.map((badge) => (
                <CarouselItem
                  key={badge.id}
                  className="pl-3 basis-1/2 sm:basis-1/3"
                >
                  <TrustBadgeItem badge={badge} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        </div>
      </div>
    </section>
  );
}

// Export default badges for external use
export { defaultBadges };
