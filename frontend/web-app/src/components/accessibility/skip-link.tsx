'use client';

/**
 * Skip Link Component
 *
 * Provides keyboard users and screen reader users a way to skip
 * repetitive navigation and jump directly to main content.
 *
 * WCAG 2.4.1: Bypass Blocks (Level A)
 * @see https://www.w3.org/WAI/WCAG21/Understanding/bypass-blocks.html
 */

interface SkipLinkProps {
  /** ID of the target element to skip to */
  targetId?: string;
  /** Text to display in the skip link */
  children?: React.ReactNode;
}

export function SkipLink({
  targetId = 'main-content',
  children = 'Bỏ qua đến nội dung chính',
}: SkipLinkProps) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 transition-all"
    >
      {children}
    </a>
  );
}

/**
 * Multiple Skip Links Component
 *
 * For pages with multiple landmark regions, provide skip links
 * to each major section.
 */
interface SkipLinksProps {
  links?: Array<{
    targetId: string;
    label: string;
  }>;
}

export function SkipLinks({
  links = [
    { targetId: 'main-content', label: 'Bỏ qua đến nội dung chính' },
    { targetId: 'footer', label: 'Bỏ qua đến footer' },
  ],
}: SkipLinksProps) {
  return (
    <nav aria-label="Skip links" className="skip-links">
      {links.map((link) => (
        <a
          key={link.targetId}
          href={`#${link.targetId}`}
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 transition-all"
        >
          {link.label}
        </a>
      ))}
    </nav>
  );
}
