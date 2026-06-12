'use client';

import { cn } from '@/lib/utils';

interface SkipLinkProps {
  href?: string;
  children?: React.ReactNode;
  className?: string;
}

/**
 * SkipLink - Accessibility skip navigation link
 *
 * Allows keyboard users to skip directly to main content,
 * bypassing repetitive navigation elements.
 *
 * WCAG 2.4.1: Bypass Blocks (Level A)
 *
 * The link is visually hidden until focused via keyboard navigation.
 */
export function SkipLink({
  href = '#main-content',
  children = 'Bỏ qua đến nội dung chính',
  className,
}: SkipLinkProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.querySelector(href);
    if (target) {
      // Focus the target element
      (target as HTMLElement).focus();
      // Scroll to the target
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      className={cn(
        // Visually hidden by default
        'sr-only-focusable',
        // When focused, show as fixed element at top
        'focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100]',
        'focus:px-4 focus:py-2 focus:rounded-md',
        'focus:bg-primary focus:text-primary-foreground',
        'focus:font-medium focus:text-sm',
        'focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
        'transition-opacity',
        className
      )}
    >
      {children}
    </a>
  );
}

/**
 * SkipLinks - Multiple skip links for complex pages
 */
export function SkipLinks() {
  return (
    <div className="skip-links">
      <SkipLink href="#main-content">Bỏ qua đến nội dung chính</SkipLink>
      <SkipLink href="#footer">Bỏ qua đến footer</SkipLink>
    </div>
  );
}
