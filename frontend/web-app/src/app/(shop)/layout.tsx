import { ViewTransition } from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { CommitmentBar } from '@/components/layout/commitment-bar';
import { SkipLink } from '@/components/layout/skip-link';

/**
 * Shop Layout — shared shell for all shop pages
 *
 * Category sidebar is rendered only on the homepage (inside Homepage component),
 * not globally — product listing/detail/cart/checkout pages are full-width.
 */
export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <Header />
      <CommitmentBar />
      <main
        id="main-content"
        className="flex-1 outline-none bg-[#F5F5FA]"
        tabIndex={-1}
        role="main"
      >
        <ViewTransition>{children}</ViewTransition>
      </main>
      <Footer />
    </div>
  );
}
