'use client';

import Link from 'next/link';
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CategoryMiniData {
  id: string;
  name: string;
  slug: string;
  icon: LucideIcon;
  iconBgColor?: string;
  iconColor?: string;
}

interface CategoryCardMiniProps {
  category: CategoryMiniData;
  className?: string;
}

export function CategoryCardMini({ category, className }: CategoryCardMiniProps) {
  const Icon = category.icon;

  return (
    <Link
      href={`/products?category=${category.slug}`}
      className={cn(
        'flex flex-col items-center gap-2 p-3 rounded-xl',
        'bg-card hover:bg-muted transition-colors',
        'group',
        className
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center w-12 h-12 rounded-xl',
          'transition-transform group-hover:scale-110',
          category.iconBgColor || 'bg-primary/10'
        )}
      >
        <Icon
          className={cn(
            'h-6 w-6',
            category.iconColor || 'text-primary'
          )}
        />
      </div>
      <span className="text-xs font-medium text-center line-clamp-2">
        {category.name}
      </span>
    </Link>
  );
}
