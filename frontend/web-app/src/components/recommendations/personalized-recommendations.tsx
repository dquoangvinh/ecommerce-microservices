'use client';

import Link from 'next/link';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ShoppingCart, Sparkles, User } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { usePersonalizedRecommendations, useTrackEvent } from '@/hooks/use-recommendations';
import { useCart } from '@/hooks/use-cart';
import { cn, badgeClasses } from '@/lib/utils';
import type { RecommendationWithProduct } from '@/types';

interface PersonalizedRecommendationsProps {
  limit?: number;
  title?: string;
  showLoginPrompt?: boolean;
  className?: string;
}

export function PersonalizedRecommendations({
  limit = 8,
  title = 'Dành cho bạn',
  showLoginPrompt = true,
  className = '',
}: PersonalizedRecommendationsProps) {
  const { data: session, status } = useSession();
  const { data: products, isLoading, error } = usePersonalizedRecommendations(limit);
  const { addItem } = useCart();
  const trackEvent = useTrackEvent();

  const handleAddToCart = (item: RecommendationWithProduct) => {
    if (!item.product) return;
    addItem({
      productId: item.productId,
      productName: item.product.name,
      productSlug: item.product.slug,
      productImage: item.product.images?.[0]?.url,
      sku: item.product.sku,
      price: item.product.price,
      quantity: 1,
    });
    toast.success('Đã thêm vào giỏ hàng');
    trackEvent.mutate({
      productId: item.productId,
      eventType: 'ADD_TO_CART',
    });
  };

  const handleProductClick = (productId: string) => {
    trackEvent.mutate({
      productId,
      eventType: 'VIEW',
    });
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(price);
  };

  // Not authenticated
  if (status === 'unauthenticated' && showLoginPrompt) {
    return (
      <section className={className}>
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          {title}
        </h2>
        <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
          <div className={cn("px-6", "py-8 text-center")}>
            <User className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-muted-foreground">
              Đăng nhập để nhận gợi ý sản phẩm phù hợp với bạn
            </p>
            <a href="/api/signin">
              <Button className="mt-4">Đăng nhập</Button>
            </a>
          </div>
        </div>
      </section>
    );
  }

  // Loading state
  if (status === 'loading' || isLoading) {
    return (
      <section className={className}>
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          {title}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
              <div className={cn("px-6", "p-0")}>
                <Skeleton className="aspect-square w-full" />
                <div className="p-3 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // Error or no data
  if (error || !products || products.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-primary" />
        {title}
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {products.map((item) => {
          const product = item.product;
          if (!product) return null;

          const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
          const discountPercent = hasDiscount
            ? Math.round(((product.compareAtPrice! - product.price) / product.compareAtPrice!) * 100)
            : 0;

          return (
            <div key={item.productId} className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "group overflow-hidden")}>
              <div className={cn("px-6", "p-0")}>
                <Link
                  href={`/products/${product.slug}`}
                  onClick={() => handleProductClick(item.productId)}
                  className="block"
                >
                  <div className="relative aspect-square overflow-hidden bg-muted">
                    {product.images?.[0]?.url ? (
                      <Image
                        src={product.images[0].url}
                        alt={product.name}
                        fill
                        className="object-cover transition-transform group-hover:scale-105"
                        sizes="(max-width: 768px) 50vw, 25vw"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Sparkles className="w-8 h-8" />
                      </div>
                    )}
                    {hasDiscount && (
                      <span className={cn(badgeClasses(), "absolute top-2 left-2 bg-red-500")}>
                        -{discountPercent}%
                      </span>
                    )}
                    {item.reason && (
                      <span className={cn(badgeClasses("secondary"), "absolute bottom-2 left-2 text-xs max-w-[calc(100%-1rem)] truncate")}>
                        {item.reason}
                      </span>
                    )}
                  </div>
                </Link>
                <div className="p-3 space-y-2">
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => handleProductClick(item.productId)}
                    className="block"
                  >
                    <h3 className="font-medium text-sm line-clamp-2 hover:text-primary transition-colors">
                      {product.name}
                    </h3>
                  </Link>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-primary">
                      {formatPrice(product.price)}
                    </span>
                    {hasDiscount && (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatPrice(product.compareAtPrice!)}
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => handleAddToCart(item)}
                  >
                    <ShoppingCart className="w-4 h-4 mr-1" />
                    Thêm vào giỏ
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
