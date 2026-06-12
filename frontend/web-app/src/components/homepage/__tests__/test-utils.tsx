import React from 'react';
import { render, type RenderOptions } from '@testing-library/react';

/**
 * Custom render function that includes common providers
 */
function customRender(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) {
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
  }

  return render(ui, { wrapper: Wrapper, ...options });
}

// Re-export everything from testing-library
export * from '@testing-library/react';

// Override render with custom render
export { customRender as render };

/**
 * Mock next/image for testing
 */
export function mockNextImage() {
  jest.mock('next/image', () => ({
    __esModule: true,
    default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
      // eslint-disable-next-line @next/next/no-img-element
      return <img {...props} alt={props.alt || ''} />;
    },
  }));
}

/**
 * Mock next/link for testing
 */
export function mockNextLink() {
  jest.mock('next/link', () => ({
    __esModule: true,
    default: ({
      children,
      href,
    }: {
      children: React.ReactNode;
      href: string;
    }) => <a href={href}>{children}</a>,
  }));
}

/**
 * Create a mock product for testing
 */
export function createMockProduct(overrides = {}) {
  return {
    id: 'test-product-1',
    name: 'Test Product',
    slug: 'test-product',
    image: '/images/test-product.jpg',
    price: 1000000,
    originalPrice: 1200000,
    rating: 4.5,
    reviewCount: 100,
    soldCount: 500,
    inStock: true,
    badges: [],
    ...overrides,
  };
}

/**
 * Wait for a specific amount of time
 */
export function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mock matchMedia for testing responsive components
 */
export function mockMatchMedia(matches: boolean = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}
