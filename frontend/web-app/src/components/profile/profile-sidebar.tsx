'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import {
  User as UserIcon,
  ShoppingBag,
  MapPin,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

interface ProfileSidebarProps {
  className?: string;
  avatarUrl?: string;
  fullName?: string;
}

const navItems = [
  { href: '/profile', icon: UserIcon, key: 'accountInfo' as const },
  { href: '/orders', icon: ShoppingBag, key: 'orders' as const },
  { href: '/profile/addresses', icon: MapPin, key: 'addresses' as const },
];

export function ProfileSidebar({ className, avatarUrl, fullName }: ProfileSidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const t = useTranslations('profile.sidebar');

  const displayName = fullName || session?.user?.name || '';
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  return (
    <aside className={className}>
      {/* Avatar + name */}
      <div className="flex items-center gap-3 mb-4 pb-4">
        <Avatar className="h-12 w-12 shrink-0">
          <AvatarImage src={avatarUrl || session?.user?.image || undefined} />
          <AvatarFallback className="text-sm">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t('accountOf')}</p>
          <p className="text-sm font-semibold truncate">{displayName}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav>
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors',
                    isActive
                      ? 'text-primary font-medium bg-primary/5'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span>{t(item.key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
