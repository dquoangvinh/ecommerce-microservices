import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';

/**
 * Legal Layout
 *
 * Public-facing layout with Header and Footer for legal pages:
 * - Privacy Policy
 * - Terms of Service
 */
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main
        id="main-content"
        className="flex-1 outline-none"
        tabIndex={-1}
        role="main"
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
