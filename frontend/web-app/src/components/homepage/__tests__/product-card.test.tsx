import { render, screen, fireEvent } from '@testing-library/react';
import { ProductCard } from '../products/product-card';
import { createMockProduct } from './test-utils';

// Mock next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} alt={props.alt || ''} />;
  },
}));

// Mock next/link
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

describe('ProductCard', () => {
  const mockProduct = createMockProduct();

  it('renders product information correctly', () => {
    render(<ProductCard product={mockProduct} />);

    expect(screen.getByText('Test Product')).toBeInTheDocument();
    expect(screen.getByAltText('Test Product')).toBeInTheDocument();
  });

  it('displays price correctly', () => {
    render(<ProductCard product={mockProduct} />);

    // Price should be formatted in VND
    expect(screen.getByText(/1\.000\.000/)).toBeInTheDocument();
  });

  it('shows discount badge when product has original price', () => {
    const productWithDiscount = createMockProduct({
      price: 800000,
      originalPrice: 1000000,
    });

    render(<ProductCard product={productWithDiscount} />);

    // Should show 20% discount
    expect(screen.getByText('-20%')).toBeInTheDocument();
  });

  it('shows original price with strikethrough', () => {
    render(<ProductCard product={mockProduct} />);

    // Original price should be displayed
    expect(screen.getByText(/1\.200\.000/)).toBeInTheDocument();
  });

  it('displays rating stars', () => {
    render(<ProductCard product={mockProduct} />);

    // Should show review count
    expect(screen.getByText('(100)')).toBeInTheDocument();
  });

  it('displays sold count', () => {
    render(<ProductCard product={mockProduct} />);

    expect(screen.getByText(/Đã bán 500/)).toBeInTheDocument();
  });

  it('shows out of stock overlay when product is not in stock', () => {
    const outOfStockProduct = createMockProduct({ inStock: false });

    render(<ProductCard product={outOfStockProduct} />);

    expect(screen.getByText('Hết hàng')).toBeInTheDocument();
  });

  it('disables add to cart button when out of stock', () => {
    const outOfStockProduct = createMockProduct({ inStock: false });

    render(<ProductCard product={outOfStockProduct} />);

    const button = screen.getByRole('button', { name: /Hết hàng/i });
    expect(button).toBeDisabled();
  });

  it('calls onAddToCart when add to cart button is clicked', () => {
    const onAddToCart = jest.fn();

    render(<ProductCard product={mockProduct} onAddToCart={onAddToCart} />);

    const button = screen.getByRole('button', { name: /Thêm vào giỏ/i });
    fireEvent.click(button);

    expect(onAddToCart).toHaveBeenCalledWith(mockProduct.id);
  });

  it('renders badges correctly', () => {
    const productWithBadges = createMockProduct({
      badges: [
        { text: 'HOT', variant: 'hot' },
        { text: 'Mới', variant: 'new' },
      ],
    });

    render(<ProductCard product={productWithBadges} />);

    expect(screen.getByText('HOT')).toBeInTheDocument();
    expect(screen.getByText('Mới')).toBeInTheDocument();
  });

  it('links to product detail page', () => {
    render(<ProductCard product={mockProduct} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/products/test-product');
  });

  it('formats sold count with k suffix for large numbers', () => {
    const popularProduct = createMockProduct({ soldCount: 5432 });

    render(<ProductCard product={popularProduct} />);

    expect(screen.getByText(/Đã bán 5.4k/)).toBeInTheDocument();
  });

  it('hides quick actions when showQuickActions is false', () => {
    render(<ProductCard product={mockProduct} showQuickActions={false} />);

    expect(
      screen.queryByRole('button', { name: /Xem nhanh/i })
    ).not.toBeInTheDocument();
  });
});
