/**
 * MSW handlers for Products API
 *
 * These handlers mock the product-service API endpoints.
 * Used with Next.js testProxy for E2E tests.
 *
 * API Base URL: http://localhost:8080/api/v1/products
 */

import { http, HttpResponse } from 'msw';

// API base URL (through API Gateway)
const API_BASE = 'http://localhost:8080';

/**
 * Mock product data
 */
export const mockProducts = [
  {
    id: 'prod-001',
    name: 'Laptop Gaming ASUS ROG',
    slug: 'laptop-gaming-asus-rog',
    description: 'Laptop gaming cao cấp với RTX 4080',
    price: 45000000,
    originalPrice: 50000000,
    currency: 'VND',
    images: ['/images/products/laptop-1.jpg'],
    status: 'ACTIVE',
    stockQuantity: 10,
    category: {
      id: 'cat-001',
      name: 'Laptop',
      slug: 'laptop',
    },
    featured: true,
  },
  {
    id: 'prod-002',
    name: 'iPhone 15 Pro Max',
    slug: 'iphone-15-pro-max',
    description: 'iPhone mới nhất từ Apple',
    price: 34990000,
    originalPrice: 36990000,
    currency: 'VND',
    images: ['/images/products/iphone-1.jpg'],
    status: 'ACTIVE',
    stockQuantity: 25,
    category: {
      id: 'cat-002',
      name: 'Smartphone',
      slug: 'smartphone',
    },
    featured: true,
  },
  {
    id: 'prod-003',
    name: 'Tai nghe Sony WH-1000XM5',
    slug: 'tai-nghe-sony-wh-1000xm5',
    description: 'Tai nghe chống ồn cao cấp',
    price: 8500000,
    originalPrice: 9500000,
    currency: 'VND',
    images: ['/images/products/headphone-1.jpg'],
    status: 'ACTIVE',
    stockQuantity: 50,
    category: {
      id: 'cat-003',
      name: 'Phụ kiện',
      slug: 'phu-kien',
    },
    featured: false,
  },
];

/**
 * Mock categories
 */
export const mockCategories = [
  { id: 'cat-001', name: 'Laptop', slug: 'laptop', productCount: 15 },
  { id: 'cat-002', name: 'Smartphone', slug: 'smartphone', productCount: 25 },
  { id: 'cat-003', name: 'Phụ kiện', slug: 'phu-kien', productCount: 100 },
];

/**
 * Handler: GET /api/v1/products
 * Returns paginated list of products
 */
export const getProductsHandler = http.get(
  `${API_BASE}/api/v1/products`,
  ({ request }) => {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '0');
    const size = parseInt(url.searchParams.get('size') || '20');
    const search = url.searchParams.get('keyword') || url.searchParams.get('search');
    const categoryId = url.searchParams.get('categoryId');

    let filteredProducts = [...mockProducts];

    // Filter by search keyword
    if (search) {
      const searchLower = search.toLowerCase();
      filteredProducts = filteredProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(searchLower) ||
          p.description.toLowerCase().includes(searchLower)
      );
    }

    // Filter by category
    if (categoryId) {
      filteredProducts = filteredProducts.filter(
        (p) => p.category.id === categoryId
      );
    }

    // Paginate
    const start = page * size;
    const end = start + size;
    const content = filteredProducts.slice(start, end);

    return HttpResponse.json({
      success: true,
      data: {
        content,
        totalElements: filteredProducts.length,
        totalPages: Math.ceil(filteredProducts.length / size),
        page,
        size,
        first: page === 0,
        last: end >= filteredProducts.length,
      },
    });
  }
);

/**
 * Handler: GET /api/v1/products/:id
 * Returns single product by ID
 */
export const getProductByIdHandler = http.get(
  `${API_BASE}/api/v1/products/:id`,
  ({ params }) => {
    const { id } = params;
    const product = mockProducts.find((p) => p.id === id);

    if (!product) {
      return HttpResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    return HttpResponse.json({
      success: true,
      data: product,
    });
  }
);

/**
 * Handler: GET /api/v1/products/slug/:slug
 * Returns single product by slug
 */
export const getProductBySlugHandler = http.get(
  `${API_BASE}/api/v1/products/slug/:slug`,
  ({ params }) => {
    const { slug } = params;
    const product = mockProducts.find((p) => p.slug === slug);

    if (!product) {
      return HttpResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    return HttpResponse.json({
      success: true,
      data: product,
    });
  }
);

/**
 * Handler: GET /api/v1/products/featured
 * Returns featured products
 */
export const getFeaturedProductsHandler = http.get(
  `${API_BASE}/api/v1/products/featured`,
  ({ request }) => {
    const url = new URL(request.url);
    const size = parseInt(url.searchParams.get('size') || '10');

    const featuredProducts = mockProducts.filter((p) => p.featured);
    const content = featuredProducts.slice(0, size);

    return HttpResponse.json({
      success: true,
      data: {
        content,
        totalElements: featuredProducts.length,
        totalPages: 1,
        page: 0,
        size,
      },
    });
  }
);

/**
 * Handler: GET /api/v1/products/search
 * Search products
 */
export const searchProductsHandler = http.get(
  `${API_BASE}/api/v1/products/search`,
  ({ request }) => {
    const url = new URL(request.url);
    const keyword = url.searchParams.get('keyword') || '';
    const page = parseInt(url.searchParams.get('page') || '0');
    const size = parseInt(url.searchParams.get('size') || '20');

    const searchLower = keyword.toLowerCase();
    const filteredProducts = mockProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower)
    );

    const start = page * size;
    const end = start + size;
    const content = filteredProducts.slice(start, end);

    return HttpResponse.json({
      success: true,
      data: {
        content,
        totalElements: filteredProducts.length,
        totalPages: Math.ceil(filteredProducts.length / size),
        page,
        size,
      },
    });
  }
);

/**
 * Handler: GET /api/v1/categories
 * Returns all categories
 */
export const getCategoriesHandler = http.get(
  `${API_BASE}/api/v1/categories`,
  () => {
    return HttpResponse.json({
      success: true,
      data: mockCategories,
    });
  }
);

/**
 * All product handlers combined
 */
export const productHandlers = [
  getProductsHandler,
  getProductByIdHandler,
  getProductBySlugHandler,
  getFeaturedProductsHandler,
  searchProductsHandler,
  getCategoriesHandler,
];
