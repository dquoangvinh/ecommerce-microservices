import { auth } from './auth';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Next.js 16 Proxy (replaces middleware)
 *
 * Route protection (defense-in-depth, backs up `authorized` callback):
 * - /admin/login - always accessible (no auth)
 * - /admin/*     - requires login → redirect /admin/login
 * - /cart, /checkout, /orders, /profile - requires login → redirect /login
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/proxy
 * @see https://authjs.dev/getting-started/session-management/protecting
 */
export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const pathname = nextUrl.pathname;

  // Admin login page - always accessible
  if (pathname === '/admin/login') {
    return NextResponse.next({ request: { headers: req.headers } });
  }

  // Admin routes - redirect to /admin/login (not /login)
  if (pathname.startsWith('/admin')) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/admin/login', nextUrl);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Customer protected routes - redirect to /login
  const isOnCart = pathname.startsWith('/cart');
  const isOnCheckout = pathname.startsWith('/checkout');
  const isOnOrders = pathname.startsWith('/orders');
  const isOnProfile = pathname.startsWith('/profile');

  if (isOnCart || isOnCheckout || isOnProfile || isOnOrders) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL('/login', nextUrl));
    }
  }

  // For API routes: strip NextAuth cookies before forwarding to gateway
  // (cookies can exceed Tomcat's 8KB header limit, causing 400 errors)
  if (pathname.startsWith('/api/v1/')) {
    const headers = new Headers(req.headers);
    headers.delete('cookie');
    return NextResponse.next({ request: { headers } });
  }

  // Forward all headers for non-API routes
  return NextResponse.next({
    request: {
      headers: req.headers,
    },
  });
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
