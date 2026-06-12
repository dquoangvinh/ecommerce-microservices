'use client';

import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardAction, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { CategoryCardMini, type CategoryMiniData } from './category-card-mini';
import {
  defaultCategories,
  getCategoryColor,
  type CategoryItem,
} from './category-data';

interface CategoryGridMobileProps {
  categories?: CategoryItem[];
  showViewAll?: boolean;
  viewAllHref?: string;
  className?: string;
}

/** Map CategoryItem[] → CategoryMiniData[] with colors */
function toMiniData(items: CategoryItem[]): CategoryMiniData[] {
  return items.map((c) => {
    const color = getCategoryColor(c.slug);
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      icon: c.icon,
      iconBgColor: color.bg,
      iconColor: color.text,
    };
  });
}

export function CategoryGridMobile({
  categories,
  showViewAll = true,
  viewAllHref = '/products',
  className,
}: CategoryGridMobileProps) {
  const items = toMiniData(categories || defaultCategories);

  return (
    <section
      className={cn('lg:hidden py-4', className)}
      aria-label="Danh mục sản phẩm"
    >
      <div className="container mx-auto px-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Danh mục</CardTitle>
            {showViewAll && (
              <CardAction>
                <Link href={viewAllHref}>
                  <Button variant="ghost" size="sm" className="text-primary h-auto p-0">
                    Xem tất cả
                  </Button>
                </Link>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-4 gap-2">
              {items.slice(0, 8).map((category) => (
                <CategoryCardMini key={category.id} category={category} />
              ))}
            </div>

            {showViewAll && items.length > 8 && (
              <Link href={viewAllHref} className="block mt-3">
                <Button variant="outline" className="w-full gap-2">
                  <MoreHorizontal className="h-4 w-4" />
                  Xem tất cả danh mục
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
