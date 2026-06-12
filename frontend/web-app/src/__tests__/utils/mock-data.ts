import type { Cart, CartItem, Product, User, Order, Category } from '@/types';

/**
 * Mock cart item factory
 */
export function createMockCartItem(overrides?: Partial<CartItem>): CartItem {
  return {
    productId: 'product-1',
    productName: 'Test Product',
    productSlug: 'test-product',
    productImage: 'https://example.com/image.jpg',
    sku: 'SKU-001',
    price: 100000,
    quantity: 1,
    ...overrides,
  };
}

/**
 * Mock cart factory
 */
export function createMockCart(overrides?: Partial<Cart>): Cart {
  const items = overrides?.items || [createMockCartItem()];
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    userId: 'user-1',
    items,
    totalItems,
    totalAmount,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Mock product factory
 */
export function createMockProduct(overrides?: Partial<Product>): Product {
  return {
    id: 'product-1',
    name: 'Test Product',
    slug: 'test-product',
    sku: 'SKU-001',
    description: 'This is a test product description',
    shortDescription: 'Test product',
    price: 100000,
    compareAtPrice: 120000,
    status: 'ACTIVE',
    featured: false,
    categories: [],
    images: [
      {
        id: 'image-1',
        url: 'https://example.com/image.jpg',
        altText: 'Test product image',
        position: 0,
        isPrimary: true,
      },
    ],
    averageRating: 4.5,
    reviewCount: 10,
    stockQuantity: 100,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Mock user factory
 */
export function createMockUser(overrides?: Partial<User>): User {
  return {
    id: 'user-1',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    phone: '0123456789',
    role: 'USER',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Mock category factory
 */
export function createMockCategory(overrides?: Partial<Category>): Category {
  return {
    id: 'category-1',
    name: 'Test Category',
    slug: 'test-category',
    description: 'Test category description',
    ...overrides,
  };
}

/**
 * Mock order factory
 */
export function createMockOrder(overrides?: Partial<Order>): Order {
  return {
    id: 'order-1',
    orderNumber: 'ORD-20260107-001',
    userId: 'user-1',
    status: 'PENDING',
    items: [
      {
        id: 'order-item-1',
        productId: 'product-1',
        productName: 'Test Product',
        productSlug: 'test-product',
        productImage: 'https://example.com/image.jpg',
        sku: 'SKU-001',
        price: 100000,
        quantity: 1,
        total: 100000,
      },
    ],
    shippingAddress: {
      fullName: 'Test User',
      phone: '0123456789',
      addressLine1: '123 Test Street',
      city: 'Ho Chi Minh City',
      postalCode: '70000',
      country: 'Vietnam',
    },
    subtotal: 100000,
    shippingCost: 30000,
    tax: 10000,
    discount: 0,
    total: 140000,
    paymentStatus: 'PENDING',
    paymentMethod: 'COD',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Mock API response wrapper
 */
export function createMockApiResponse<T>(data: T, overrides?: { success?: boolean; message?: string }) {
  return {
    success: overrides?.success ?? true,
    message: overrides?.message ?? 'Success',
    data,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Mock session data
 */
export function createMockSession(overrides?: Partial<{
  user: Partial<User>;
  accessToken: string;
  expires: string;
}>) {
  return {
    user: {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
      ...overrides?.user,
    },
    accessToken: overrides?.accessToken ?? 'mock-access-token',
    expires: overrides?.expires ?? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  };
}
