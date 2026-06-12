'use client';

import Link from 'next/link';
import { type LucideIcon } from 'lucide-react';
import { cn, badgeClasses } from '@/lib/utils';

export interface QuickLinkData {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
  iconBgColor: string;
  iconColor: string;
  badge?: string;
}

interface QuickLinkItemProps {
  item: QuickLinkData;
  className?: string;
}

export function QuickLinkItem({ item, className }: QuickLinkItemProps) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      className={cn(
        'group flex flex-col items-center gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors min-w-[72px]',
        className
      )}
    >
      <div className="relative">
        <div
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center transition-transform group-hover:scale-110',
            item.iconBgColor
          )}
        >
          <Icon className={cn('h-6 w-6', item.iconColor)} />
        </div>
        {item.badge && (
          <span
            className={cn(badgeClasses("destructive"), "absolute -top-1 -right-1 px-1.5 py-0.5 text-[10px] font-bold")}
          >
            {item.badge}
          </span>
        )}
      </div>
      <span className="text-xs text-center text-foreground font-medium leading-tight line-clamp-2">
        {item.label}
      </span>
    </Link>
  );
}
