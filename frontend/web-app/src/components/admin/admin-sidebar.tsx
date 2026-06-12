'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { federatedLogout } from '@/lib/auth-actions';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Sparkles,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
  BadgeCheck,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

// ─── Types ───────────────────────────────────────────────

interface SubItem {
  nameKey: string;
  href: string;
}

interface NavMainItem {
  nameKey: string;
  icon: LucideIcon;
  items: SubItem[];
}

interface NavFlatItem {
  nameKey: string;
  href: string;
  icon: LucideIcon;
}

interface AdminSidebarProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

// ─── Navigation Data ─────────────────────────────────────

// Collapsible groups — sidebar-07 NavMain pattern
const navMain: NavMainItem[] = [
  {
    nameKey: 'orderGroup',
    icon: ShoppingCart,
    items: [
      { nameKey: 'orders', href: '/admin/orders' },
      { nameKey: 'payments', href: '/admin/payments' },
    ],
  },
  {
    nameKey: 'catalog',
    icon: Package,
    items: [
      { nameKey: 'products', href: '/admin/products' },
      { nameKey: 'categories', href: '/admin/categories' },
      { nameKey: 'inventory', href: '/admin/inventory' },
    ],
  },
  {
    nameKey: 'customerGroup',
    icon: Users,
    items: [
      { nameKey: 'customers', href: '/admin/customers' },
      { nameKey: 'reviews', href: '/admin/reviews' },
    ],
  },
];

// Flat items — no sub-items
const navTop: NavFlatItem[] = [
  { nameKey: 'dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
];

const navBottom: NavFlatItem[] = [
  { nameKey: 'recommendations', href: '/admin/recommendations', icon: Sparkles },
];

// ─── Helpers ─────────────────────────────────────────────

function isItemActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + '/');
}

function hasActiveChild(pathname: string, items: SubItem[]) {
  return items.some((item) => isItemActive(pathname, item.href));
}

// ─── Component ───────────────────────────────────────────

export function AdminSidebar({ user }: AdminSidebarProps) {
  const pathname = usePathname();
  const t = useTranslations('admin.sidebar');
  const { isMobile } = useSidebar();

  const initials =
    user?.name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase() || 'AD';

  return (
    <Sidebar variant="inset" collapsible="icon">
      {/* Header — single-line (dashboard-01 pattern) */}
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <Link href="/admin/dashboard">
                <span className="text-lg font-bold tracking-tight">
                  Tech<span className="text-primary">Hub</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* Top flat items (Dashboard) */}
        <SidebarGroup>
          <SidebarMenu>
            {navTop.map((item) => (
              <SidebarMenuItem key={item.nameKey}>
                <SidebarMenuButton
                  asChild
                  isActive={isItemActive(pathname, item.href)}
                  tooltip={t(item.nameKey)}
                >
                  <Link href={item.href}>
                    <item.icon aria-hidden="true" />
                    <span>{t(item.nameKey)}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        {/* Main navigation — sidebar-07 NavMain pattern */}
        <SidebarGroup>
          <SidebarGroupLabel>{t('overview')}</SidebarGroupLabel>
          <SidebarMenu>
            {navMain.map((group) => (
              <Collapsible
                key={group.nameKey}
                asChild
                defaultOpen={hasActiveChild(pathname, group.items)}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip={t(group.nameKey)}>
                      <group.icon aria-hidden="true" />
                      <span>{t(group.nameKey)}</span>
                      <ChevronRight aria-hidden="true" className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {group.items.map((item) => (
                        <SidebarMenuSubItem key={item.nameKey}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={isItemActive(pathname, item.href)}
                          >
                            <Link href={item.href}>
                              <span>{t(item.nameKey)}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        {/* Bottom flat items (AI Recommendations) */}
        <SidebarGroup>
          <SidebarGroupLabel>{t('ai')}</SidebarGroupLabel>
          <SidebarMenu>
            {navBottom.map((item) => (
              <SidebarMenuItem key={item.nameKey}>
                <SidebarMenuButton
                  asChild
                  isActive={isItemActive(pathname, item.href)}
                  tooltip={t(item.nameKey)}
                >
                  <Link href={item.href}>
                    <item.icon aria-hidden="true" />
                    <span>{t(item.nameKey)}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer — NavUser (sidebar-07 nav-user pattern) */}
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage
                      src={user?.image || undefined}
                      alt={user?.name || 'Admin'}
                    />
                    <AvatarFallback className="rounded-lg">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">
                      {user?.name || 'Admin'}
                    </span>
                    <span className="truncate text-xs">{user?.email}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" aria-hidden="true" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                side={isMobile ? 'bottom' : 'right'}
                align="end"
                sideOffset={4}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage
                        src={user?.image || undefined}
                        alt={user?.name || 'Admin'}
                      />
                      <AvatarFallback className="rounded-lg">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">
                        {user?.name || 'Admin'}
                      </span>
                      <span className="truncate text-xs">{user?.email}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem>
                    <BadgeCheck aria-hidden="true" />
                    <span>{t('account')}</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    const logoutUrl = await federatedLogout('/admin/login');
                    window.location.href = logoutUrl;
                  }}
                >
                  <LogOut aria-hidden="true" />
                  <span>{t('signOut')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
