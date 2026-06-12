import { NextResponse } from 'next/server';

/**
 * Resolves a product UUID to its slug and 307-redirects to `/products/[slug]`.
 *
 * Order items snapshot `productId` (UUID) but NOT `productSlug`. The customer
 * PDP is slug-only — linking directly with `productSlug=undefined` resolves
 * to `/products/undefined` ("Không tìm thấy"). This thin handler lets pages
 * link by the id they DO have; the redirect runs server-side, so the URL
 * bar lands on the slug URL with no UUID flash.
 *
 * Implemented as a Route Handler rather than a Page Component because
 * Page Components in this Next.js 16 Turbopack standalone build get
 * partially-prerendered at `next build` time, when `api-gateway` is not
 * resolvable on the build network — the fetch fails, `notFound()` is
 * baked into the static output, and the handler never runs at request
 * time. Route handlers are always dynamic; they ignore prerender attempts
 * and run on every request, which is exactly what we need for a per-click
 * id-to-slug resolution.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const apiBase =
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:8080';

  // Build the redirect base from the client-facing Host header (e.g.
  // `localhost:3000` or the public domain) rather than `request.url`, which
  // inside Docker resolves to the container's bound interface
  // (`0.0.0.0:3000`) and breaks the browser navigation.
  const proto =
    request.headers.get('x-forwarded-proto') ??
    (request.url.startsWith('https') ? 'https' : 'http');
  const host = request.headers.get('host') ?? 'localhost:3000';
  const origin = `${proto}://${host}`;

  const res = await fetch(
    `${apiBase}/api/v1/products/${encodeURIComponent(id)}`,
    { cache: 'no-store' },
  );
  if (!res.ok) {
    console.warn(`[products/by-id] resolve failed status=${res.status} id=${id}`);
    return NextResponse.redirect(new URL('/products', origin), 307);
  }

  const body = (await res.json()) as { data?: { slug?: string } };
  const slug = body?.data?.slug;
  if (!slug) {
    console.warn(`[products/by-id] no slug for id=${id}`);
    return NextResponse.redirect(new URL('/products', origin), 307);
  }

  return NextResponse.redirect(new URL(`/products/${slug}`, origin), 307);
}
