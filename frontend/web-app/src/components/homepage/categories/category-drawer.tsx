'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, ChevronRight, ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { defaultCategories, type CategoryItem } from './category-data';

interface CategoryDrawerProps {
  categories?: CategoryItem[];
  className?: string;
}

export function CategoryDrawer({
  categories = defaultCategories,
  className,
}: CategoryDrawerProps) {
  const [open, setOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryItem | null>(null);

  const handleCategoryClick = (category: CategoryItem) => {
    if (category.subcategories && category.subcategories.length > 0) {
      setSelectedCategory(category);
    }
  };

  const handleBack = () => {
    setSelectedCategory(null);
  };

  const handleLinkClick = () => {
    setOpen(false);
    setSelectedCategory(null);
  };

  return (
    <div className={cn('lg:hidden', className)}>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button variant="outline" size="icon" className="shrink-0">
            <Menu className="h-5 w-5" />
            <span className="sr-only">Mở menu danh mục</span>
          </Button>
        </DrawerTrigger>

        <DrawerContent className="h-[85vh]">
          <DrawerHeader className="border-b">
            {selectedCategory ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleBack}
                  className="shrink-0"
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <DrawerTitle className="flex items-center gap-2">
                  <selectedCategory.icon className="h-5 w-5" />
                  {selectedCategory.name}
                </DrawerTitle>
              </div>
            ) : (
              <DrawerTitle>Danh mục sản phẩm</DrawerTitle>
            )}
          </DrawerHeader>

          <ScrollArea className="flex-1 p-4">
            {selectedCategory ? (
              // Subcategory list
              <div className="space-y-1">
                <Link
                  href={`/products?category=${selectedCategory.slug}`}
                  onClick={handleLinkClick}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg bg-primary/5 text-primary font-medium"
                >
                  Xem tất cả {selectedCategory.name}
                </Link>

                {selectedCategory.subcategories?.map((sub) => (
                  <Link
                    key={sub.slug}
                    href={`/products?category=${sub.slug}`}
                    onClick={handleLinkClick}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-muted transition-colors"
                  >
                    {sub.name}
                  </Link>
                ))}
              </div>
            ) : (
              // Main category list
              <div className="space-y-1">
                {categories.map((category) => (
                  <div key={category.id}>
                    {category.subcategories && category.subcategories.length > 0 ? (
                      <button
                        onClick={() => handleCategoryClick(category)}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-muted transition-colors"
                      >
                        <category.icon className="h-5 w-5 text-muted-foreground" />
                        <span className="flex-1 text-left">{category.name}</span>
                        <ChevronRight className="h-5 w-5 text-muted-foreground" />
                      </button>
                    ) : (
                      <Link
                        href={`/products?category=${category.slug}`}
                        onClick={handleLinkClick}
                        className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-muted transition-colors"
                      >
                        <category.icon className="h-5 w-5 text-muted-foreground" />
                        <span className="flex-1">{category.name}</span>
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          <div className="border-t p-4">
            <DrawerClose asChild>
              <Button variant="outline" className="w-full">
                Đóng
              </Button>
            </DrawerClose>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
