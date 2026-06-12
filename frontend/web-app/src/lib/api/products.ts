import { config } from '@/config';
import { api } from './client';
import type {
  Product,
  Category,
  Review,
  ApiResponse,
  PageResponse,
  ProductFilters,
  PaginationParams,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types';

const { endpoints } = config;

// Products API
export const productsApi = {
  getAll: async (
    filters?: ProductFilters,
    pagination?: PaginationParams
  ): Promise<ApiResponse<PageResponse<Product>>> => {
    const params = new URLSearchParams();

    if (filters?.keyword) params.set('keyword', filters.keyword);
    if (filters?.categoryId) params.set('categoryId', filters.categoryId);
    if (filters?.minPrice) params.set('minPrice', String(filters.minPrice));
    if (filters?.maxPrice) params.set('maxPrice', String(filters.maxPrice));
    if (filters?.status) params.set('status', filters.status);
    if (filters?.featured !== undefined) params.set('featured', String(filters.featured));
    if (filters?.sortBy) params.set('sort', `${filters.sortBy},${filters.sortOrder || 'asc'}`);

    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));

    const queryString = params.toString();
    const url = queryString ? `${endpoints.products}?${queryString}` : endpoints.products;

    return api.get(url);
  },

  getById: async (id: string): Promise<ApiResponse<Product>> => {
    return api.get(`${endpoints.products}/${id}`);
  },

  getBySlug: async (slug: string): Promise<ApiResponse<Product>> => {
    return api.get(`${endpoints.products}/slug/${slug}`);
  },

  getFeatured: async (limit = 10): Promise<ApiResponse<PageResponse<Product>>> => {
    return api.get(`${endpoints.products}?featured=true&size=${limit}`);
  },

  search: async (
    keyword: string,
    pagination?: PaginationParams
  ): Promise<ApiResponse<PageResponse<Product>>> => {
    const params = new URLSearchParams({ keyword });
    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));

    return api.get(`${endpoints.products}/search?${params.toString()}`);
  },

  /**
   * Get multiple products by IDs
   */
  getByIds: async (ids: string[], token?: string): Promise<ApiResponse<Product[]>> => {
    if (!ids.length) {
      return { success: true, data: [], timestamp: new Date().toISOString() };
    }
    const params = new URLSearchParams();
    ids.forEach((id) => params.append('ids', id));
    return api.get(`${endpoints.products}/batch?${params.toString()}`, { token });
  },
};

// Categories API
export const categoriesApi = {
  getAll: async (): Promise<ApiResponse<Category[]>> => {
    return api.get(endpoints.categories);
  },

  getById: async (id: string): Promise<ApiResponse<Category>> => {
    return api.get(`${endpoints.categories}/${id}`);
  },
};

// Admin Categories API
export const adminCategoriesApi = {
  getAll: async (token?: string): Promise<ApiResponse<Category[]>> => {
    return api.get(endpoints.categories, { token });
  },

  getById: async (id: string, token?: string): Promise<ApiResponse<Category>> => {
    return api.get(`${endpoints.categories}/${id}`, { token });
  },

  create: async (
    data: CreateCategoryRequest,
    token: string
  ): Promise<ApiResponse<Category>> => {
    return api.post(endpoints.categories, data, { token });
  },

  update: async (
    id: string,
    data: UpdateCategoryRequest,
    token: string
  ): Promise<ApiResponse<Category>> => {
    return api.put(`${endpoints.categories}/${id}`, data, { token });
  },

  delete: async (id: string, token: string): Promise<ApiResponse<void>> => {
    return api.delete(`${endpoints.categories}/${id}`, { token });
  },
};

// Admin Products API
export interface ProductImageInput {
  url: string;
  altText?: string;
  sortOrder: number;
  primary: boolean;
}

export interface VariantOptionInput {
  name: string;
  displayOrder: number;
  values: string[];
}

export interface VariantInput {
  price: number;
  compareAtPrice?: number;
  sku?: string;
  imageUrl?: string;
  defaultVariant?: boolean;
  sortOrder: number;
  optionValues: Record<string, string>;
}

export interface CreateProductRequest {
  name: string;
  slug: string;
  sku?: string;
  description?: string;
  price?: number;
  compareAtPrice?: number;
  status: 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'ARCHIVED';
  featured: boolean;
  categoryIds: string[];
  stockQuantity?: number;
  images?: ProductImageInput[];
  variantOptions?: VariantOptionInput[];
  variants?: VariantInput[];
}

export interface UpdateProductRequest extends Partial<CreateProductRequest> {
  id: string;
}

export const adminProductsApi = {
  getAll: async (
    filters?: ProductFilters & { status?: string },
    pagination?: PaginationParams,
    token?: string
  ): Promise<ApiResponse<PageResponse<Product>>> => {
    const params = new URLSearchParams();

    if (filters?.keyword) params.set('keyword', filters.keyword);
    if (filters?.categoryId) params.set('categoryId', filters.categoryId);
    if (filters?.minPrice) params.set('minPrice', String(filters.minPrice));
    if (filters?.maxPrice) params.set('maxPrice', String(filters.maxPrice));
    if (filters?.status) params.set('status', filters.status);
    if (filters?.featured !== undefined) params.set('featured', String(filters.featured));
    if (filters?.sortBy) params.set('sort', `${filters.sortBy},${filters.sortOrder || 'asc'}`);

    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));

    const queryString = params.toString();
    const url = queryString ? `${endpoints.adminProducts}?${queryString}` : `${endpoints.adminProducts}`;

    return api.get(url, { token });
  },

  getById: async (id: string, token: string): Promise<ApiResponse<Product>> => {
    return api.get(`${endpoints.adminProducts}/${id}`, { token });
  },

  create: async (data: CreateProductRequest, token: string): Promise<ApiResponse<Product>> => {
    return api.post(`${endpoints.adminProducts}`, data, { token });
  },

  update: async (id: string, data: Partial<CreateProductRequest>, token: string): Promise<ApiResponse<Product>> => {
    return api.put(`${endpoints.adminProducts}/${id}`, data, { token });
  },

  delete: async (id: string, token: string): Promise<ApiResponse<void>> => {
    return api.delete(`${endpoints.adminProducts}/${id}`, { token });
  },

  updateStatus: async (
    id: string,
    status: 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'ARCHIVED',
    token: string
  ): Promise<ApiResponse<Product>> => {
    return api.patch(`${endpoints.adminProducts}/${id}/status`, { status }, { token });
  },

};

// Reviews API
export const reviewsApi = {
  getByProduct: async (
    productId: string,
    pagination?: PaginationParams
  ): Promise<ApiResponse<PageResponse<Review>>> => {
    const params = new URLSearchParams();
    if (pagination?.page !== undefined) params.set('page', String(pagination.page));
    if (pagination?.size) params.set('size', String(pagination.size));

    const queryString = params.toString();
    const url = queryString
      ? `${endpoints.products}/${productId}/reviews?${queryString}`
      : `${endpoints.products}/${productId}/reviews`;

    return api.get(url);
  },

  create: async (
    productId: string,
    data: { rating: number; title?: string; comment?: string },
    token: string
  ): Promise<ApiResponse<Review>> => {
    return api.post(`${endpoints.products}/${productId}/reviews`, data, { token });
  },
};
