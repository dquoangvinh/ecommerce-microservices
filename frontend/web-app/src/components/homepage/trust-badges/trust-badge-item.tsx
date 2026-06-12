'use client';

import { type LucideIcon } from 'lucide-react';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { cn } from '@/lib/utils';

export interface TrustBadgeData {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  details?: string;
}

interface TrustBadgeItemProps {
  badge: TrustBadgeData;
  className?: string;
}

export function TrustBadgeItem({ badge, className }: TrustBadgeItemProps) {
  const Icon = badge.icon;

  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild>
        <div
          className={cn(
            'flex flex-col items-center text-center gap-2 p-3 rounded-lg cursor-pointer transition-all',
            'hover:bg-muted/50 hover:shadow-sm',
            className
          )}
          role="listitem"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 transition-transform group-hover:scale-110">
            <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">{badge.title}</h3>
            <p className="text-xs text-muted-foreground hidden sm:block">
              {badge.description}
            </p>
          </div>
        </div>
      </HoverCardTrigger>

      {badge.details && (
        <HoverCardContent className="w-64" align="center">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">{badge.title}</h4>
              <p className="text-xs text-muted-foreground">{badge.details}</p>
            </div>
          </div>
        </HoverCardContent>
      )}
    </HoverCard>
  );
}
