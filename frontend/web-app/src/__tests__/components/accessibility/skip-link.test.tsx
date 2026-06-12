/**
 * Unit tests for SkipLink component
 *
 * Tests accessibility features:
 * - Correct href target
 * - Screen reader visibility
 * - Keyboard focus behavior
 */

import { render, screen } from '@testing-library/react';
import { SkipLink, SkipLinks } from '@/components/accessibility/skip-link';

describe('SkipLink', () => {
  it('should render with default props', () => {
    render(<SkipLink />);

    const link = screen.getByRole('link', { name: 'Bỏ qua đến nội dung chính' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '#main-content');
  });

  it('should render with custom targetId', () => {
    render(<SkipLink targetId="custom-target" />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '#custom-target');
  });

  it('should render with custom children', () => {
    render(<SkipLink>Skip to navigation</SkipLink>);

    const link = screen.getByRole('link', { name: 'Skip to navigation' });
    expect(link).toBeInTheDocument();
  });

  it('should have sr-only class for screen reader visibility', () => {
    render(<SkipLink />);

    const link = screen.getByRole('link');
    expect(link).toHaveClass('sr-only');
  });

  it('should have focus:not-sr-only for visibility on focus', () => {
    render(<SkipLink />);

    const link = screen.getByRole('link');
    expect(link).toHaveClass('focus:not-sr-only');
  });
});

describe('SkipLinks', () => {
  it('should render with default links', () => {
    render(<SkipLinks />);

    const nav = screen.getByRole('navigation', { name: 'Skip links' });
    expect(nav).toBeInTheDocument();

    const mainLink = screen.getByRole('link', { name: 'Bỏ qua đến nội dung chính' });
    const footerLink = screen.getByRole('link', { name: 'Bỏ qua đến footer' });

    expect(mainLink).toHaveAttribute('href', '#main-content');
    expect(footerLink).toHaveAttribute('href', '#footer');
  });

  it('should render with custom links', () => {
    const customLinks = [
      { targetId: 'products', label: 'Jump to products' },
      { targetId: 'reviews', label: 'Jump to reviews' },
      { targetId: 'contact', label: 'Jump to contact' },
    ];

    render(<SkipLinks links={customLinks} />);

    customLinks.forEach((link) => {
      const linkElement = screen.getByRole('link', { name: link.label });
      expect(linkElement).toHaveAttribute('href', `#${link.targetId}`);
    });
  });

  it('should render correct number of links', () => {
    const customLinks = [
      { targetId: 'section1', label: 'Section 1' },
      { targetId: 'section2', label: 'Section 2' },
    ];

    render(<SkipLinks links={customLinks} />);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
  });

  it('should have aria-label on navigation element', () => {
    render(<SkipLinks />);

    const nav = screen.getByRole('navigation');
    expect(nav).toHaveAttribute('aria-label', 'Skip links');
  });
});
