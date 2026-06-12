'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { federatedLogout } from '@/lib/auth-actions';
import { ShoppingCart, Menu, LogOut, Home, User, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCartStore } from '@/stores';
import { cn, badgeClasses } from '@/lib/utils';
import { SearchBar } from './search-bar';

const categories = [
  { name: 'điện thoại', href: '/products?category=dien-thoai-phu-kien' },
  { name: 'laptop', href: '/products?category=laptop-pc' },
  { name: 'âm thanh', href: '/products?category=am-thanh' },
  { name: 'smartwatch', href: '/products?category=thiet-bi-deo' },
  { name: 'gaming', href: '/products?category=gaming' },
  { name: 'smarthome', href: '/products?category=smarthome' },
];

const mobileNavigation = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Điện thoại', href: '/products?category=dien-thoai-phu-kien' },
  { name: 'Laptop', href: '/products?category=laptop-pc' },
  { name: 'Âm thanh', href: '/products?category=am-thanh' },
  { name: 'Smartwatch', href: '/products?category=thiet-bi-deo' },
  { name: 'Flash Sale', href: '/flash-sale' },
];

export function Header() {
  const { data: session, status } = useSession();
  const cart = useCartStore((state) => state.cart);
  const clearCartOnLogout = useCartStore((state) => state.clearCartOnLogout);

  const handleLogout = async () => {
    // Clear local cart first for security (shared device protection)
    clearCartOnLogout();
    // Federated logout: clear NextAuth session + Keycloak SSO session
    const logoutUrl = await federatedLogout('/');
    window.location.href = logoutUrl;
  };

  const cartItemCount = cart?.totalItems || 0;

  return (
    <header className="sticky top-0 z-50 w-full bg-background">
      <div className="container mx-auto px-4">
        <div className="flex h-[64px] items-center gap-4 lg:gap-8">
          {/* Logo: icon + text horizontal */}
          <Link href="/" className="flex items-center shrink-0">
            <span className="text-xl font-bold tracking-tight">
              Tech<span className="text-primary">Hub</span>
            </span>
          </Link>

          {/* Search Bar with Autocomplete (cmdk-based, see search-bar.tsx) */}
          <div className="hidden md:block flex-1 max-w-2xl">
            <SearchBar />
          </div>

          {/* Category links - Desktop */}
          <nav
            aria-label="Danh mục nhanh"
            className="hidden lg:flex items-center gap-4 text-sm text-muted-foreground"
          >
            {categories.slice(0, 4).map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="hover:text-primary transition-colors whitespace-nowrap"
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-1 lg:gap-2 ml-auto">
            {/* Home - Desktop */}
            <Link
              href="/"
              className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-muted transition-colors"
            >
              <Home className="h-5 w-5 text-primary" />
              <span className="text-sm">Trang chủ</span>
            </Link>

            {/* Account */}
            {status === 'loading' ? (
              <div className="h-8 w-8 animate-pulse rounded-full bg-muted" aria-label="Đang tải" />
            ) : session?.user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="rounded-full hover:ring-2 hover:ring-ring hover:ring-offset-2 ring-offset-background transition-all"
                    aria-label={`Menu tài khoản, ${session.user.name || session.user.email}`}
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={session.user.image || undefined}
                        alt={`Ảnh đại diện của ${session.user.name || 'người dùng'}`}
                      />
                      <AvatarFallback>
                        {session.user.name?.charAt(0).toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="flex items-center gap-2 p-2">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={session.user.image || undefined} />
                      <AvatarFallback>
                        {session.user.name?.charAt(0).toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      {session.user.name && (
                        <p className="font-medium text-sm">{session.user.name}</p>
                      )}
                      {session.user.email && (
                        <p className="text-xs text-muted-foreground truncate max-w-[160px]">
                          {session.user.email}
                        </p>
                      )}
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile">Thông tin tài khoản</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/orders">Đơn hàng của tôi</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-red-600 cursor-pointer"
                    onClick={handleLogout}
                  >
                    <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                    Đăng xuất
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <a
                href="/api/signin"
                className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-muted transition-colors"
              >
                <User className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm">Tài khoản</span>
              </a>
            )}

            {/* Cart */}
            <Link
              href="/cart"
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-muted transition-colors"
              aria-label={`Giỏ hàng${cartItemCount > 0 ? `, ${cartItemCount} sản phẩm` : ''}`}
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                {cartItemCount > 0 && (
                  <span
                    className={cn(badgeClasses("destructive"), "absolute -top-2 -right-2 h-4 min-w-[16px] rounded-full px-1 flex items-center justify-center text-[10px]")}
                  >
                    {cartItemCount > 99 ? '99+' : cartItemCount}
                  </span>
                )}
              </div>
              <span className="hidden lg:inline text-sm sr-only lg:not-sr-only">Giỏ hàng</span>
            </Link>

            {/* Mobile Menu */}
            <Sheet>
              <SheetTrigger asChild className="md:hidden">
                <Button variant="ghost" size="icon" aria-label="Mở menu di động">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px] sm:w-[400px]">
                <nav className="flex flex-col gap-4 mt-8" aria-label="Menu di động">
                  {/* Mobile Search — same component as desktop */}
                  <div className="mb-4">
                    <SearchBar />
                  </div>

                  {mobileNavigation.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      className="text-lg font-medium hover:text-primary"
                    >
                      {item.name}
                    </Link>
                  ))}

                  <div className="border-t pt-4 mt-4">
                    {session?.user ? (
                      <>
                        <div className="flex items-center gap-3 mb-4">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={session.user.image || undefined} />
                            <AvatarFallback>
                              {session.user.name?.charAt(0).toUpperCase() || 'U'}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{session.user.name}</p>
                            <p className="text-sm text-muted-foreground">{session.user.email}</p>
                          </div>
                        </div>
                        <Link href="/profile" className="block py-2 text-lg">
                          Tài khoản
                        </Link>
                        <Link href="/orders" className="block py-2 text-lg">
                          Đơn hàng
                        </Link>
                        <button
                          onClick={handleLogout}
                          className="block py-2 text-lg text-red-600"
                        >
                          Đăng xuất
                        </button>
                      </>
                    ) : (
                      <div className="flex gap-3">
                        <a href="/api/signin" className="flex-1">
                          <Button variant="outline" className="w-full">
                            Đăng nhập
                          </Button>
                        </a>
                        <Link href="/register" className="flex-1">
                          <Button className="w-full">Đăng ký</Button>
                        </Link>
                      </div>
                    )}
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
