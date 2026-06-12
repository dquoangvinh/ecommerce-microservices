import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductCard } from '../product/product-card';
import type { Product } from '@/types';

// Mock the useCart hook
const mockAddItem = jest.fn();
jest.mock('@/hooks/use-cart', () => ({
  useCart: () => ({
    addItem: mockAddItem,
    isSyncing: false,
    isAuthenticated: true,
  }),
  createCartItem: (product: { id: string; name: string; slug: string; sku: string; price: number; images?: Array<{ url: string; isPrimary?: boolean }> }, quantity: number) => {
    const primaryImage = product.images?.find(img => img.isPrimary) || product.images?.[0];
    return {
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      productImage: primaryImage?.url,
      sku: product.sku,
      price: product.price,
      quantity,
    };
  },
}));

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock config
jest.mock('@/config', () => ({
  config: {
    images: {
      productFallback: '/placeholder.jpg',
    },
  },
}));

const createMockProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'product-1',
  name: 'Test Product',
  slug: 'test-product',
  description: 'A test product description',
  price: 99.99,
  sku: 'TEST-SKU-001',
  stockQuantity: 10,
  images: [
    { id: 'img-1', url: '/test-image.jpg', altText: 'Test Image', isPrimary: true },
  ],
  categories: [{ id: 'cat-1', name: 'Electronics', slug: 'electronics' }],
  averageRating: 4.5,
  reviewCount: 100,
  featured: false,
  active: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

describe('ProductCard Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders product name', () => {
      const product = createMockProduct({ name: 'Amazing Product' });
      render(<ProductCard product={product} />);
      expect(screen.getByText('Amazing Product')).toBeInTheDocument();
    });

    it('renders product price', () => {
      const product = createMockProduct({ price: 49.99 });
      render(<ProductCard product={product} />);
      expect(screen.getByText('$49.99')).toBeInTheDocument();
    });

    it('renders product category', () => {
      const product = createMockProduct({
        categories: [{ id: 'cat-1', name: 'Clothing', slug: 'clothing' }],
      });
      render(<ProductCard product={product} />);
      expect(screen.getByText('Clothing')).toBeInTheDocument();
    });

    it('renders product rating and review count', () => {
      const product = createMockProduct({
        averageRating: 4.5,
        reviewCount: 100,
      });
      render(<ProductCard product={product} />);
      expect(screen.getByText('4.5')).toBeInTheDocument();
      expect(screen.getByText('(100)')).toBeInTheDocument();
    });

    it('renders compare at price with strikethrough', () => {
      const product = createMockProduct({
        price: 79.99,
        compareAtPrice: 99.99,
      });
      render(<ProductCard product={product} />);
      expect(screen.getByText('$79.99')).toBeInTheDocument();
      expect(screen.getByText('$99.99')).toBeInTheDocument();
    });

    it('renders discount badge when compareAtPrice exists', () => {
      const product = createMockProduct({
        price: 80,
        compareAtPrice: 100,
      });
      render(<ProductCard product={product} />);
      expect(screen.getByText('-20%')).toBeInTheDocument();
    });

    it('renders featured badge when product is featured', () => {
      const product = createMockProduct({ featured: true });
      render(<ProductCard product={product} />);
      expect(screen.getByText('Featured')).toBeInTheDocument();
    });

    it('renders product link to detail page', () => {
      const product = createMockProduct({ slug: 'awesome-product' });
      render(<ProductCard product={product} />);
      const links = screen.getAllByRole('link');
      expect(links[0]).toHaveAttribute('href', '/products/awesome-product');
    });
  });

  describe('Add to Cart', () => {
    it('renders Add to Cart button', () => {
      const product = createMockProduct();
      render(<ProductCard product={product} />);
      expect(screen.getByRole('button', { name: /add to cart/i })).toBeInTheDocument();
    });

    it('calls addItem when Add to Cart is clicked', async () => {
      const product = createMockProduct();
      render(<ProductCard product={product} />);

      await userEvent.click(screen.getByRole('button', { name: /add to cart/i }));

      expect(mockAddItem).toHaveBeenCalledWith({
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        productImage: product.images![0].url,
        sku: product.sku,
        price: product.price,
        quantity: 1,
      });
    });

    it('shows Out of Stock when stockQuantity is 0', () => {
      const product = createMockProduct({ stockQuantity: 0 });
      render(<ProductCard product={product} />);
      expect(screen.getByRole('button', { name: /out of stock/i })).toBeInTheDocument();
    });

    it('disables button when product is out of stock', () => {
      const product = createMockProduct({ stockQuantity: 0 });
      render(<ProductCard product={product} />);
      expect(screen.getByRole('button', { name: /out of stock/i })).toBeDisabled();
    });
  });

  describe('Price Formatting', () => {
    it('formats price as USD currency', () => {
      const product = createMockProduct({ price: 1234.56 });
      render(<ProductCard product={product} />);
      expect(screen.getByText('$1,234.56')).toBeInTheDocument();
    });

    it('handles zero price', () => {
      const product = createMockProduct({ price: 0 });
      render(<ProductCard product={product} />);
      expect(screen.getByText('$0.00')).toBeInTheDocument();
    });
  });

  describe('Image Handling', () => {
    it('uses primary image when available', () => {
      const product = createMockProduct({
        images: [
          { id: 'img-1', url: '/secondary.jpg', altText: 'Secondary', isPrimary: false },
          { id: 'img-2', url: '/primary.jpg', altText: 'Primary', isPrimary: true },
        ],
      });
      render(<ProductCard product={product} />);
      const img = screen.getByAltText(product.name);
      expect(img).toHaveAttribute('src', expect.stringContaining('primary.jpg'));
    });

    it('uses first image when no primary exists', () => {
      const product = createMockProduct({
        images: [
          { id: 'img-1', url: '/first.jpg', altText: 'First', isPrimary: false },
          { id: 'img-2', url: '/second.jpg', altText: 'Second', isPrimary: false },
        ],
      });
      render(<ProductCard product={product} />);
      const img = screen.getByAltText(product.name);
      expect(img).toHaveAttribute('src', expect.stringContaining('first.jpg'));
    });
  });
});
