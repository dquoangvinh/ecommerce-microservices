'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from '@/components/ui/carousel';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ProductCard, type ProductData } from './product-card';
import { ProductCarouselSkeleton } from './product-card-skeleton';

const ITEM_BASIS = 'basis-1/2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6';

interface ProductSectionProps {
  title: string;
  products: ProductData[];
  viewAllHref?: string;
  viewAllText?: string;
  isLoading?: boolean;
  className?: string;
}

export function ProductSection({
  title,
  products,
  viewAllHref,
  viewAllText = 'Xem tất cả',
  isLoading = false,
  className,
}: ProductSectionProps) {
  return (
    <section className={cn('py-6', className)} aria-label={title}>
      <div className="bg-card text-card-foreground rounded-xl py-6 shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between px-6 mb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          {viewAllHref && (
            <Link href={viewAllHref}>
              <Button variant="ghost" size="sm" className="gap-1 text-primary hover:text-primary/80">
                {viewAllText}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          )}
        </div>

        {/* Content */}
        <div className="relative px-6">
          {isLoading ? (
            <ProductCarouselSkeleton />
          ) : products.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <p>Không có sản phẩm</p>
            </div>
          ) : (
            <Carousel opts={{ align: 'start', dragFree: true }}>
              <CarouselContent className="-ml-3">
                {products.map((product) => (
                  <CarouselItem key={product.id} className={cn('pl-3', ITEM_BASIS)}>
                    <ProductCard product={product} />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="-left-3 top-1/2 -translate-y-1/2 h-8 w-8 bg-background/80 hover:bg-background shadow-md disabled:hidden" />
              <CarouselNext className="-right-3 top-1/2 -translate-y-1/2 h-8 w-8 bg-background/80 hover:bg-background shadow-md disabled:hidden" />
            </Carousel>
          )}
        </div>
      </div>
    </section>
  );
}

// Demo data for development
export const demoProducts: ProductData[] = [
  {
    id: '1',
    name: 'iPhone 15 Pro Max 256GB - Titan Tự Nhiên',
    slug: 'iphone-15-pro-max-256gb-titan-tu-nhien',
    image: '/images/products/iphone-15-pro-max.jpg',
    price: 29990000,
    originalPrice: 34990000,
    rating: 4.8,
    reviewCount: 1256,
    soldCount: 5432,
    badges: [{ text: 'HOT', variant: 'hot' }],
    inStock: true,
  },
  {
    id: '2',
    name: 'Samsung Galaxy S24 Ultra 512GB',
    slug: 'samsung-galaxy-s24-ultra-512gb',
    image: '/images/products/galaxy-s24-ultra.jpg',
    price: 27990000,
    originalPrice: 33990000,
    rating: 4.7,
    reviewCount: 892,
    soldCount: 2341,
    badges: [{ text: 'Best Seller', variant: 'bestseller' }],
    inStock: true,
  },
  {
    id: '3',
    name: 'MacBook Air M3 13" 256GB',
    slug: 'macbook-air-m3-13-256gb',
    image: '/images/products/macbook-air-m3.jpg',
    price: 24490000,
    originalPrice: 27990000,
    rating: 4.9,
    reviewCount: 567,
    soldCount: 1234,
    badges: [{ text: 'Mới', variant: 'new' }],
    inStock: true,
  },
  {
    id: '4',
    name: 'Apple Watch Series 9 GPS 45mm',
    slug: 'apple-watch-series-9-gps-45mm',
    image: '/images/products/apple-watch-9.jpg',
    price: 9490000,
    originalPrice: 11990000,
    rating: 4.6,
    reviewCount: 423,
    soldCount: 876,
    inStock: true,
  },
  {
    id: '5',
    name: 'AirPods Pro 2 USB-C',
    slug: 'airpods-pro-2-usb-c',
    image: '/images/products/airpods-pro-2.jpg',
    price: 5490000,
    originalPrice: 6990000,
    rating: 4.8,
    reviewCount: 2341,
    soldCount: 8765,
    badges: [{ text: 'Sale', variant: 'sale' }],
    inStock: true,
  },
  {
    id: '6',
    name: 'iPad Pro M4 11" 256GB WiFi',
    slug: 'ipad-pro-m4-11-256gb-wifi',
    image: '/images/products/ipad-pro-m4.jpg',
    price: 25990000,
    originalPrice: 28990000,
    rating: 4.9,
    reviewCount: 234,
    soldCount: 567,
    badges: [{ text: 'Mới', variant: 'new' }],
    inStock: true,
  },
  {
    id: '7',
    name: 'Sony WH-1000XM5 - Đen',
    slug: 'sony-wh-1000xm5-den',
    image: '/images/products/sony-xm5.jpg',
    price: 6490000,
    originalPrice: 8490000,
    rating: 4.7,
    reviewCount: 876,
    soldCount: 2345,
    inStock: true,
  },
  {
    id: '8',
    name: 'Xiaomi 14 Ultra 512GB',
    slug: 'xiaomi-14-ultra-512gb',
    image: '/images/products/xiaomi-14-ultra.jpg',
    price: 19990000,
    originalPrice: 24990000,
    rating: 4.5,
    reviewCount: 345,
    soldCount: 678,
    badges: [{ text: 'Sale', variant: 'sale' }],
    inStock: true,
  },
  {
    id: '9',
    name: 'OPPO Find X7 Ultra',
    slug: 'oppo-find-x7-ultra',
    image: '/images/products/oppo-find-x7.jpg',
    price: 22990000,
    rating: 4.4,
    reviewCount: 123,
    soldCount: 234,
    badges: [{ text: 'Mới', variant: 'new' }],
    inStock: true,
  },
  {
    id: '10',
    name: 'Logitech MX Master 3S',
    slug: 'logitech-mx-master-3s',
    image: '/images/products/mx-master-3s.jpg',
    price: 2490000,
    originalPrice: 2990000,
    rating: 4.8,
    reviewCount: 567,
    soldCount: 3456,
    inStock: false,
  },
];
