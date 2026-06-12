'use client';

import { Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  X,
  AlertCircle,
  RefreshCw,
  Home,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';
import { ProductGrid } from '@/components/product';
import { productsApi } from '@/lib/api/products';
import { fetchCategoryTree, type CategoryTreeItem } from '@/lib/api/categories';
import { cn, badgeClasses } from '@/lib/utils';
import type { Product, ProductFilters } from '@/types';
import { LayoutGrid } from 'lucide-react';

const sortOptions = [
  { value: 'soldCount-desc', label: 'Phổ biến' },
  { value: 'createdAt-desc', label: 'Mới nhất' },
  { value: 'price-asc', label: 'Giá thấp đến cao' },
  { value: 'price-desc', label: 'Giá cao đến thấp' },
];

const priceRanges = [
  { label: 'Dưới 500K', min: 0, max: 500000 },
  { label: '500K - 2M', min: 500000, max: 2000000 },
  { label: '2M - 10M', min: 2000000, max: 10000000 },
  { label: 'Trên 10M', min: 10000000, max: undefined },
];

const PAGE_SIZE = 20;

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [categoryTree, setCategoryTree] = useState<CategoryTreeItem[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter states from URL
  const keyword = searchParams.get('keyword') || '';
  const category = searchParams.get('category') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sortBy = searchParams.get('sort') || 'soldCount-desc';

  // Track if this is a "load more" vs fresh load
  const isLoadMoreRef = useRef(false);


  // Fetch category tree on mount
  useEffect(() => {
    fetchCategoryTree()
      .then(setCategoryTree)
      .catch((err) => console.error('Failed to fetch categories:', err));
  }, []);

  // Build flat slug→{id, item, parent} lookup from tree (memoized)
  const categoryLookup = useMemo(() => {
    const map = new Map<string, { id: string; item: CategoryTreeItem; parent?: CategoryTreeItem }>();
    for (const root of categoryTree) {
      map.set(root.slug, { id: root.id, item: root });
      if (root.children) {
        for (const child of root.children) {
          map.set(child.slug, { id: child.id, item: child, parent: root });
        }
      }
    }
    return map;
  }, [categoryTree]);

  // Serialize search params to a single string key to avoid double-firing
  const searchKey = searchParams.toString();

  // Whether the category tree has loaded (needed to resolve slug → UUID)
  const categoryTreeLoaded = categoryTree.length > 0;

  // Fetch products when URL params change (waits for category tree if category param present)
  useEffect(() => {
    const params = new URLSearchParams(searchKey);
    const cat = params.get('category') || '';

    // If a category slug is in the URL but the tree hasn't loaded yet, skip —
    // the effect will re-fire once categoryTreeLoaded becomes true.
    if (cat && !categoryTreeLoaded) return;

    const fetchProducts = async () => {
      const isLoadMore = isLoadMoreRef.current;
      isLoadMoreRef.current = false;

      if (isLoadMore) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const kw = params.get('keyword') || '';
        const minP = params.get('minPrice') || '';
        const maxP = params.get('maxPrice') || '';
        const sort = params.get('sort') || 'soldCount-desc';
        const page = parseInt(params.get('page') || '0', 10);

        const [sortField, sortOrder] = sort.split('-') as [ProductFilters['sortBy'], 'asc' | 'desc'];

        let categoryId: string | undefined;
        if (cat) {
          categoryId = categoryLookup.get(cat)?.id;
        }

        const filters: ProductFilters = {
          keyword: kw || undefined,
          categoryId,
          minPrice: minP ? parseFloat(minP) : undefined,
          maxPrice: maxP ? parseFloat(maxP) : undefined,
          sortBy: sortField as ProductFilters['sortBy'],
          sortOrder: sortOrder,
          status: 'ACTIVE',
        };

        const response = await productsApi.getAll(filters, { page, size: PAGE_SIZE });

        if (response.data) {
          const newProducts = response.data.content || [];
          if (isLoadMore && page > 0) {
            // Deduplicate by product ID to prevent React key warnings
            setProducts(prev => {
              const existingIds = new Set(prev.map(p => p.id));
              const unique = newProducts.filter(p => !existingIds.has(p.id));
              return [...prev, ...unique];
            });
          } else {
            setProducts(newProducts);
          }
          setTotalProducts(response.data.totalElements || 0);
          setCurrentPage(response.data.page || 0);
          setTotalPages(response.data.totalPages || 0);
        }
      } catch (err) {
        console.error('Failed to fetch products:', err);
        setError(err instanceof Error ? err.message : 'Không thể tải sản phẩm. Vui lòng thử lại.');
        if (!isLoadMore) setProducts([]);
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    };

    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey, categoryTreeLoaded]);

  // ── URL update helpers ──

  const updateParam = useCallback((key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '0'); // Reset to first page
    router.push(`/products?${params.toString()}`);
  }, [router, searchParams]);

  const handleCategoryClick = (slug: string) => {
    updateParam('category', category === slug ? null : slug);
  };

  const handlePriceRange = (min: number, max: number | undefined) => {
    const params = new URLSearchParams(searchParams.toString());
    const currentMin = searchParams.get('minPrice');
    const currentMax = searchParams.get('maxPrice');

    // Toggle off if same range
    if (currentMin === String(min) && (max === undefined ? !currentMax : currentMax === String(max))) {
      params.delete('minPrice');
      params.delete('maxPrice');
    } else {
      params.set('minPrice', String(min));
      if (max !== undefined) {
        params.set('maxPrice', String(max));
      } else {
        params.delete('maxPrice');
      }
    }
    params.set('page', '0');
    router.push(`/products?${params.toString()}`);
  };

  const handleSortChange = (value: string) => {
    updateParam('sort', value === 'soldCount-desc' ? null : value);
  };

  const handleLoadMore = () => {
    isLoadMoreRef.current = true;
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(currentPage + 1));
    router.push(`/products?${params.toString()}`);
  };

  const clearFilters = () => {
    router.push('/products');
  };

  const handleRetry = () => {
    window.location.reload();
  };

  // Active filter count (category is navigation, not a filter)
  const activeFiltersCount = [keyword, minPrice, maxPrice].filter(Boolean).length;

  // Current price range match
  const activePriceRange = priceRanges.findIndex(r =>
    minPrice === String(r.min) && (r.max === undefined ? !maxPrice : maxPrice === String(r.max))
  );

  // Find selected category + parent info from lookup
  const selectedEntry = category ? categoryLookup.get(category) : undefined;
  const selectedCategory = selectedEntry?.item;
  const parentCategory = selectedEntry?.parent;

  const hasMore = currentPage < totalPages - 1;

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-4 sm:px-6">
      {/* ── Breadcrumb ── */}
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/" className="flex items-center gap-1">
                <Home className="h-3.5 w-3.5" />
                Trang chủ
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {selectedCategory ? (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/products">Tất cả sản phẩm</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {parentCategory && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <Link href={`/products?category=${parentCategory.slug}`}>
                        {parentCategory.name}
                      </Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                </>
              )}
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{selectedCategory.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          ) : (
            <BreadcrumbItem>
              <BreadcrumbPage>Tất cả sản phẩm</BreadcrumbPage>
            </BreadcrumbItem>
          )}
        </BreadcrumbList>
      </Breadcrumb>

      {/* ── Page Title ── */}
      <h1 className="text-xl font-bold mb-4">
        {selectedCategory ? selectedCategory.name : 'Tất cả sản phẩm'}
        {!isLoading && (
          <span className="text-sm font-normal text-muted-foreground ml-2">
            ({totalProducts} sản phẩm)
          </span>
        )}
      </h1>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Lỗi</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* ── Subcategory Grid (Tiki "Khám phá theo danh mục") ── */}
      {selectedCategory?.children && selectedCategory.children.length > 0 && (
        <Card className="mb-3 shadow-none">
          <CardContent className="p-4">
            <h2 className="text-sm font-semibold mb-3">Khám phá theo danh mục</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {selectedCategory.children.filter(c => c.active).map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => updateParam('category', sub.slug)}
                  className="group flex flex-col items-center gap-2 rounded-lg border p-3 hover:border-primary hover:shadow-sm transition-all"
                >
                  <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-muted flex items-center justify-center">
                    {sub.imageUrl ? (
                      <Image
                        src={sub.imageUrl}
                        alt={sub.name}
                        fill
                        className="object-cover"
                        sizes="64px"
                      />
                    ) : (
                      <LayoutGrid className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                  <span className="text-xs text-center font-medium group-hover:text-primary transition-colors line-clamp-2">
                    {sub.name}
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Horizontal Filter Bar (Tiki style) ── */}
      <div className="rounded-lg border bg-card mb-3">
        {/* Row 1: Category chips (hidden when category selected) + Sort */}
        <div className="flex items-center gap-3 px-4 py-3 overflow-x-auto">
          {/* Category chips — only show when no category is selected */}
          {!category && (
            <div className="flex items-center gap-2 flex-1 min-w-0 overflow-x-auto scrollbar-none">
              <span className="text-sm font-medium text-muted-foreground shrink-0">Danh mục</span>
              <Separator orientation="vertical" className="h-5" />
              {categoryTree.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryClick(cat.slug)}
                  className="shrink-0 px-3 py-1.5 rounded-full text-sm border transition-colors bg-background text-foreground border-border hover:border-primary hover:text-primary"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* Sort dropdown */}
          <div className={cn("flex items-center gap-2 shrink-0", !category && "ml-auto")}>
            <span className="text-sm text-muted-foreground hidden sm:block">Sắp xếp</span>
            <Select value={sortBy} onValueChange={handleSortChange}>
              <SelectTrigger className="w-[160px] h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator />

        {/* Row 2: Price range chips + active filters */}
        <div className="flex items-center gap-3 px-4 py-2.5 overflow-x-auto">
          {/* Price range chips */}
          {priceRanges.map((range, idx) => (
            <button
              key={idx}
              onClick={() => handlePriceRange(range.min, range.max)}
              className={cn(
                'shrink-0 px-3 py-1.5 rounded-full text-sm border transition-colors',
                activePriceRange === idx
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-foreground border-border hover:border-primary hover:text-primary'
              )}
            >
              {range.label}
            </button>
          ))}

          {/* Search keyword (if active) */}
          {keyword && (
            <>
              <Separator orientation="vertical" className="h-5" />
              <span className={cn(badgeClasses('secondary'), 'gap-1 shrink-0')}>
                &quot;{keyword}&quot;
                <button onClick={() => updateParam('keyword', null)}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            </>
          )}

          {/* Clear all filters */}
          {activeFiltersCount > 0 && (
            <button
              onClick={clearFilters}
              className="shrink-0 hidden sm:inline-flex items-center gap-1 text-sm text-primary hover:underline ml-auto"
            >
              Xóa bộ lọc
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ── Product Grid (full width, no sidebar) ── */}
      <ProductGrid products={products} isLoading={isLoading} />

      {/* ── Load More Button (Tiki "Xem thêm") ── */}
      {!isLoading && !error && hasMore && (
        <div className="flex justify-center mt-6">
          <Button
            variant="outline"
            size="lg"
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="min-w-[200px]"
          >
            {isLoadingMore ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Đang tải...
              </>
            ) : (
              'Xem thêm'
            )}
          </Button>
        </div>
      )}

      {/* Loading more indicator */}
      {isLoadingMore && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 mt-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && products.length === 0 && (
        <div className="text-center py-16">
          <p className="text-lg text-muted-foreground mb-4">
            Không tìm thấy sản phẩm phù hợp.
          </p>
          <Button variant="outline" onClick={clearFilters}>
            Xóa bộ lọc
          </Button>
        </div>
      )}

    </div>
  );
}

function ProductsPageSkeleton() {
  return (
    <div className="mx-auto max-w-[1240px] px-4 py-4 sm:px-6">
      <Skeleton className="h-5 w-60 mb-4" />
      <Skeleton className="h-7 w-48 mb-4" />
      <div className="rounded-lg border bg-card mb-3 p-4 space-y-3">
        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>
        <Separator />
        <div className="flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-32 rounded-full" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-1/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsPageSkeleton />}>
      <ProductsContent />
    </Suspense>
  );
}
