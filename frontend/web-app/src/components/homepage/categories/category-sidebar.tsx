'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { defaultCategories, type CategoryItem } from './category-data';

interface CategorySidebarProps {
  categories?: CategoryItem[];
  className?: string;
}

export function CategorySidebar({
  categories = defaultCategories,
  className,
}: CategorySidebarProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  return (
    <Card className={cn('w-[230px] shrink-0 py-0 gap-0', className)}>
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-sm">Danh mục</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <nav aria-label="Danh mục sản phẩm">
          <ul className="pb-1">
            {categories.map((category) => (
              <li
                key={category.id}
                className="relative"
                onMouseEnter={() => setHoveredCategory(category.id)}
                onMouseLeave={() => setHoveredCategory(null)}
              >
                <Link
                  href={`/products?category=${category.slug}`}
                  className={cn(
                    'flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors',
                    hoveredCategory === category.id && 'bg-muted'
                  )}
                >
                  <category.icon className="h-5 w-5 text-muted-foreground shrink-0" />
                  <span className="flex-1 truncate">{category.name}</span>
                  {category.subcategories && category.subcategories.length > 0 && (
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  )}
                </Link>

                {/* Subcategory flyout menu */}
                {hoveredCategory === category.id &&
                  category.subcategories &&
                  category.subcategories.length > 0 && (
                    <Card className="absolute left-full top-0 z-50 ml-0.5 w-[200px] py-0 gap-0 animate-in fade-in-0 slide-in-from-left-1 duration-150">
                      <CardContent className="py-2 px-0">
                        <ul>
                          {category.subcategories.map((sub) => (
                            <li key={sub.slug}>
                              <Link
                                href={`/products?category=${sub.slug}`}
                                className="block px-4 py-2 text-sm text-foreground hover:bg-muted hover:text-primary transition-colors"
                              >
                                {sub.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <div className="border-t mt-2 pt-2 px-4">
                          <Link
                            href={`/products?category=${category.slug}`}
                            className="text-sm text-primary hover:underline"
                          >
                            Xem tất cả {category.name}
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  )}
              </li>
            ))}
          </ul>
        </nav>
      </CardContent>
    </Card>
  );
}
