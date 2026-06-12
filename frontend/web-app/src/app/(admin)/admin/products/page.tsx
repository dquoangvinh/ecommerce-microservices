'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Plus, Search, Package } from 'lucide-react';
import { toast } from 'sonner';
import type { Product, Category } from '@/types';
import { adminProductsApi, categoriesApi } from '@/lib/api/products';
import { inventoryApi } from '@/lib/api/inventory';
import { AdminDataTable } from '@/components/admin/shared/admin-data-table';
import { getProductsColumns, type EditableProductStatus } from '@/components/admin/products/products-columns';

// Mock data for development
const mockProducts: Product[] = [
  {
    id: '1',
    name: 'iPhone 15 Pro Max',
    slug: 'iphone-15-pro-max',
    sku: 'IP15PM-256-BK',
    description: 'Latest iPhone with A17 Pro chip',
    price: 35000000,
    compareAtPrice: 38000000,
    status: 'ACTIVE',
    featured: true,
    categories: [{ id: '1', name: 'Electronics', slug: 'electronics' }],
    images: [{ id: '1', url: '/images/product-fallback.png', altText: 'iPhone', sortOrder: 0, primary: true }],
    averageRating: 4.8,
    reviewCount: 156,
    stockQuantity: 50,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  },
  {
    id: '2',
    name: 'MacBook Air M3',
    slug: 'macbook-air-m3',
    sku: 'MBA-M3-256-SG',
    description: 'MacBook Air with M3 chip',
    price: 32000000,
    status: 'ACTIVE',
    featured: true,
    categories: [{ id: '1', name: 'Electronics', slug: 'electronics' }],
    images: [{ id: '2', url: '/images/product-fallback.png', altText: 'MacBook', sortOrder: 0, primary: true }],
    averageRating: 4.9,
    reviewCount: 89,
    stockQuantity: 25,
    createdAt: '2024-01-02T00:00:00Z',
    updatedAt: '2024-01-02T00:00:00Z',
  },
  {
    id: '3',
    name: 'AirPods Pro 2',
    slug: 'airpods-pro-2',
    sku: 'APP2-WH',
    description: 'AirPods Pro with USB-C',
    price: 6000000,
    status: 'INACTIVE',
    featured: false,
    categories: [{ id: '2', name: 'Accessories', slug: 'accessories' }],
    images: [{ id: '3', url: '/images/product-fallback.png', altText: 'AirPods', sortOrder: 0, primary: true }],
    averageRating: 4.7,
    reviewCount: 234,
    stockQuantity: 0,
    createdAt: '2024-01-03T00:00:00Z',
    updatedAt: '2024-01-03T00:00:00Z',
  },
];

const mockCategories: Category[] = [
  { id: '1', name: 'Electronics', slug: 'electronics' },
  { id: '2', name: 'Accessories', slug: 'accessories' },
  { id: '3', name: 'Clothing', slug: 'clothing' },
];

export default function AdminProductsPage() {
  const { data: session } = useSession();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);

  // Stock data from inventory service
  const [stockMap, setStockMap] = useState<Map<string, number>>(new Map());

  // Filters
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  // Pagination
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const pageSize = 10;

  const token = session?.accessToken;

  const fetchProducts = useCallback(async (showRefreshing = false) => {
    if (!token) return;
    if (showRefreshing) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const response = await adminProductsApi.getAll(
        {
          keyword: keyword || undefined,
          status: statusFilter || undefined,
          categoryId: categoryFilter || undefined,
        },
        { page, size: pageSize },
        token
      );

      if (response.data) {
        const fetchedProducts = response.data.content;

        // BFF pattern: aggregate stock data from inventory-service in parallel
        try {
          const productIds = fetchedProducts.map((p: Product) => p.id);
          if (productIds.length > 0) {
            const inventoryStock = await inventoryApi.batchCheckAvailability(productIds, token);
            const newStockMap = new Map<string, number>();
            for (const id of productIds) {
              if (inventoryStock[id]?.totalAvailable !== undefined) {
                newStockMap.set(id, inventoryStock[id].totalAvailable);
              }
            }
            setStockMap(newStockMap);
          } else {
            setStockMap(new Map());
          }
        } catch {
          // Graceful degradation: inventory-service down -> show products without stock
          setStockMap(new Map());
        }

        setProducts(fetchedProducts);
        setTotalPages(response.data.totalPages);
        setTotalElements(response.data.totalElements);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
      setProducts(mockProducts);
      // Build mock stock map from mock data
      const mockStockMap = new Map<string, number>();
      mockProducts.forEach((p) => {
        if (p.stockQuantity !== undefined) mockStockMap.set(p.id, p.stockQuantity);
      });
      setStockMap(mockStockMap);
      setTotalPages(1);
      setTotalElements(mockProducts.length);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [keyword, statusFilter, categoryFilter, page, token]);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await categoriesApi.getAll();
      if (response.data) {
        if (Array.isArray(response.data)) {
          setCategories(response.data);
        }
      }
    } catch {
      setCategories(mockCategories);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    fetchProducts();
  };

  const handleDelete = async (id: string) => {
    try {
      await adminProductsApi.delete(id, token);
      toast.success('Đã xóa sản phẩm thành công');
      fetchProducts();
    } catch (error) {
      console.error('Failed to delete product:', error);
      toast.error('Không thể xóa sản phẩm');
    }
    setDeleteDialogOpen(false);
    setProductToDelete(null);
  };

  const handleStatusChange = useCallback(async (id: string, status: EditableProductStatus) => {
    try {
      await adminProductsApi.updateStatus(id, status, token);
      toast.success('Đã cập nhật trạng thái sản phẩm');
      fetchProducts(true);
    } catch (error) {
      console.error('Failed to update status:', error);
      toast.error('Không thể cập nhật trạng thái');
    }
  }, [token, fetchProducts]);

  const handleDeleteRequest = useCallback((id: string) => {
    setProductToDelete(id);
    setDeleteDialogOpen(true);
  }, []);

  // Simple t function for column headers
  const t = useCallback((key: string): string => {
    const translations: Record<string, string> = {
      'headers.image': 'Hình ảnh',
      'headers.product': 'Sản phẩm',
      'headers.sku': 'SKU',
      'headers.category': 'Danh mục',
      'headers.price': 'Giá',
      'headers.stock': 'Tồn kho',
      'headers.status': 'Trạng thái',
    };
    return translations[key] || key;
  }, []);

  const columns = useMemo(
    () => getProductsColumns({
      onStatusChange: handleStatusChange,
      onDelete: handleDeleteRequest,
      stockMap,
      t,
    }),
    [handleStatusChange, handleDeleteRequest, stockMap, t]
  );

  const tableT = useMemo(() => ({
    showing: `Hiển thị {count} / {total} sản phẩm`,
    empty: 'Không tìm thấy sản phẩm',
    columns: 'Cột',
    rowsPerPage: 'Số dòng',
    pageOf: 'Trang {current} / {total}',
  }), []);

  const toolbar = (
    <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Tìm kiếm sản phẩm..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          className="pl-10"
        />
      </div>
      <Select value={statusFilter || 'all'} onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}>
        <SelectTrigger className="w-full sm:w-40">
          <SelectValue placeholder="Tất cả trạng thái" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tất cả trạng thái</SelectItem>
          <SelectItem value="ACTIVE">Đang bán</SelectItem>
          <SelectItem value="INACTIVE">Ngừng bán</SelectItem>
          <SelectItem value="ARCHIVED">Lưu trữ</SelectItem>
        </SelectContent>
      </Select>
      <Select value={categoryFilter || 'all'} onValueChange={(v) => setCategoryFilter(v === 'all' ? '' : v)}>
        <SelectTrigger className="w-full sm:w-40">
          <SelectValue placeholder="Tất cả danh mục" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tất cả danh mục</SelectItem>
          {categories.map((cat) => (
            <SelectItem key={cat.id} value={cat.id}>
              {cat.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit">Tìm kiếm</Button>
    </form>
  );

  return (
    <div className="flex flex-col gap-4 px-4 py-4 md:gap-6 lg:px-6 md:py-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sản phẩm</h1>
          <p className="text-muted-foreground">
            Quản lý danh mục sản phẩm ({totalElements} sản phẩm)
          </p>
        </div>
        <Link href="/admin/products/new">
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Thêm sản phẩm
          </Button>
        </Link>
      </div>

      {/* Products Table */}
      <AdminDataTable
        columns={columns}
        data={products}
        isLoading={isLoading || isRefreshing}
        pageIndex={page}
        pageSize={pageSize}
        totalPages={totalPages}
        totalElements={totalElements}
        onPageChange={setPage}
        toolbar={toolbar}
        emptyIcon={<Package className="h-12 w-12 text-muted-foreground/50" />}
        emptyTitle="Không tìm thấy sản phẩm"
        emptyDescription="Thêm sản phẩm đầu tiên để bắt đầu"
        t={tableT}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa sản phẩm</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa sản phẩm này? Hành động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => productToDelete && handleDelete(productToDelete)}
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
