'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import slugify from 'slugify';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import dynamic from 'next/dynamic';

const RichTextEditor = dynamic(
  () => import('@/components/admin/products/rich-text-editor').then((m) => m.RichTextEditor),
  { ssr: false, loading: () => <div className="h-[260px] rounded-md border motion-safe:animate-pulse bg-muted" /> }
);
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  ArrowLeft,
  ChevronRight,
  ChevronsUpDown,
  Loader2,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Category } from '@/types';
import { adminProductsApi, categoriesApi } from '@/lib/api/products';
import { inventoryApi } from '@/lib/api/inventory';
import { SalesInformationCard } from '@/components/admin/products/sales-information-card';
import { ImageUploadGrid } from '@/components/admin/products/image-upload-grid';

const imageSchema = z.object({
  url: z.string().url(),
  altText: z.string().optional(),
  sortOrder: z.number(),
  primary: z.boolean(),
});

const variantOptionSchema = z.object({
  name: z.string().min(1),
  displayOrder: z.number(),
  values: z.array(z.string().min(1)).min(1).max(20),
});

const variantSchema = z.object({
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).optional(),
  sku: z.string().max(50).optional(),
  imageUrl: z.string().optional(),
  defaultVariant: z.boolean(),
  sortOrder: z.number(),
  optionValues: z.record(z.string(), z.string()),
});

const productSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  sku: z.string().max(50).optional(),
  description: z.string().max(10000).optional(),
  price: z.number().min(0).optional(),
  compareAtPrice: z.number().min(0).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
  featured: z.boolean(),
  categoryId: z.string().min(1, 'Required'),
  stockQuantity: z.number().int().min(0).optional(),
  images: z.array(imageSchema).max(9).optional(),
  hasVariants: z.boolean(),
  variantOptions: z.array(variantOptionSchema).max(2).optional(),
  variants: z.array(variantSchema).max(100).optional(),
}).superRefine((data, ctx) => {
  if (!data.hasVariants) {
    if (!data.price || data.price <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Price required', path: ['price'] });
    }
    if (!data.sku) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'SKU required', path: ['sku'] });
    }
  }
  if (data.hasVariants) {
    if (!data.variantOptions?.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Need classification', path: ['variantOptions'] });
    }
    if (!data.variants?.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Need variants', path: ['variants'] });
    }
  }
});

type ProductFormData = z.infer<typeof productSchema>;

export default function NewProductPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const t = useTranslations('admin.products.form');
  const [categoryTree, setCategoryTree] = useState<Category[]>([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [hoveredParentId, setHoveredParentId] = useState<string | null>(null);

  const token = session?.accessToken;

  const form = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      slug: '',
      sku: '',
      description: '',
      price: 0,
      compareAtPrice: undefined,
      status: 'ACTIVE',
      featured: false,
      categoryId: '',
      stockQuantity: 0,
      images: [],
      hasVariants: false,
      variantOptions: [],
      variants: [],
    },
  });

  const { handleSubmit, control, setValue, watch, formState: { isDirty } } = form;

  const name = watch('name');
  const categoryId = watch('categoryId');
  const description = watch('description');
  const images = watch('images');

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty && !isSubmitting) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, isSubmitting]);

  // Auto-generate slug from name (supports Vietnamese)
  useEffect(() => {
    if (name) {
      setValue('slug', slugify(name, { lower: true, strict: true, locale: 'vi' }));
    }
  }, [name, setValue]);

  // Fetch category tree
  useEffect(() => {
    const fetchCategories = async () => {
      setIsCategoriesLoading(true);
      try {
        const response = await categoriesApi.getAll();
        if (response.data && Array.isArray(response.data)) {
          setCategoryTree(response.data);
        }
      } catch {
        toast.error(t('categoriesError'));
      } finally {
        setIsCategoriesLoading(false);
      }
    };
    fetchCategories();
  }, [t]);

  const onSubmit = async (data: ProductFormData) => {
    setIsSubmitting(true);
    try {
      // Validate: compareAtPrice must be > price (if both provided)
      if (data.compareAtPrice && data.price && data.compareAtPrice <= data.price) {
        toast.error(t('validation.compareAtPriceInvalid'));
        setIsSubmitting(false);
        return;
      }

      const { categoryId: catId, hasVariants, stockQuantity, ...rest } = data;
      const payload: Record<string, unknown> = { ...rest, categoryIds: [catId], status: 'ACTIVE' };

      if (hasVariants && data.variants?.length) {
        // Set product price to min variant price for listing/sorting
        const minPrice = Math.min(...data.variants.map((v) => v.price).filter((p) => p > 0));
        payload.price = minPrice || 0;
        payload.variantOptions = data.variantOptions;
        payload.variants = data.variants;
        delete payload.sku;
      } else {
        delete payload.variantOptions;
        delete payload.variants;
      }

      // Step 1: Create product
      const productRes = await adminProductsApi.create(payload, token as string);
      const productId = productRes?.data?.id;

      // Step 2: Create inventory item (API Composition — cross-service orchestration from frontend)
      if (productId && stockQuantity && stockQuantity > 0) {
        try {
          await inventoryApi.create({
            productId,
            sku: data.sku || undefined,
            warehouseId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', // Main Warehouse
            initialQuantity: stockQuantity,
          }, token as string);
        } catch (invError) {
          console.warn('Product created but inventory creation failed:', invError);
          // Product already created — don't fail the whole operation
        }
      }

      toast.success(t('toast.createSuccess'));
      router.push('/admin/products');
    } catch (error) {
      console.error('Failed to create product:', error);
      toast.error(t('toast.createError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Build category path label from selected id
  const selectedCategoryPath = useMemo(() => {
    if (!categoryId) return '';
    const findPath = (nodes: Category[], path: string[]): string[] | null => {
      for (const node of nodes) {
        if (node.id === categoryId) return [...path, node.name];
        if (node.children?.length) {
          const found = findPath(node.children, [...path, node.name]);
          if (found) return found;
        }
      }
      return null;
    };
    return findPath(categoryTree, [])?.join(' > ') || '';
  }, [categoryId, categoryTree]);

  // Get children for hovered parent in cascader
  const hoveredParentChildren = useMemo(() => {
    if (!hoveredParentId) return [];
    const parent = categoryTree.find((c) => c.id === hoveredParentId);
    return parent?.children || [];
  }, [hoveredParentId, categoryTree]);

  const handleSelectCategory = (id: string) => {
    setValue('categoryId', id, { shouldValidate: true });
    setCategoryOpen(false);
  };

  return (
    <div className="@container/main flex flex-1 flex-col">
      <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Sticky Top Header Bar — TikTok Shop style */}
        <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="flex items-center justify-between px-4 lg:px-6 py-3">
            <div className="flex items-center gap-3">
              <Link href="/admin/products">
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={t('backToProducts')}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <h1 className="text-lg font-semibold text-balance">
                {t('pageTitle')}
              </h1>
            </div>
            <Button
              type="submit"
              disabled={isSubmitting || !token}
            >
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Save className="mr-2 h-4 w-4" aria-hidden="true" />
              )}
              {t('actions.create')}
            </Button>
          </div>
        </div>

        {/* Main Content — Single column, full width */}
        <div className="space-y-6 px-4 lg:px-6 py-6">
          {/* Basic Information (includes Images, Name, Category, SKU — TikTok Shop style) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-balance">{t('sections.basicInfo')}</CardTitle>
              <CardDescription>{t('sections.basicInfoDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Images — Drag & drop upload via presigned URL + LocalStack S3 */}
                <ImageUploadGrid
                  images={images || []}
                  onImagesChange={(newImages) => setValue('images', newImages, { shouldDirty: true })}
                  token={token}
                />

                <hr className="border-border" />
                {/* Product Name */}
                <FormField
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('fields.name')} *</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t('fields.namePlaceholder')}
                          autoComplete="off"
                        />
                      </FormControl>
                      <FormMessage>{t('validation.nameRequired')}</FormMessage>
                    </FormItem>
                  )}
                />

                {/* Category — Cascader (TikTok Shop style, single-select) */}
                <FormField
                  control={control}
                  name="categoryId"
                  render={() => (
                    <FormItem>
                      <FormLabel>{t('sections.categories')} *</FormLabel>
                      <FormControl>
                        <Popover open={categoryOpen} onOpenChange={(open) => {
                          setCategoryOpen(open);
                          if (open && categoryTree.length > 0) {
                            setHoveredParentId(categoryTree[0].id);
                          }
                        }}>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              role="combobox"
                              aria-expanded={categoryOpen}
                              className="w-full justify-between font-normal"
                            >
                              <span className={cn('truncate', !selectedCategoryPath && 'text-muted-foreground')}>
                                {selectedCategoryPath || t('categoryPlaceholder')}
                              </span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[480px] p-0 overscroll-contain" align="start">
                            {isCategoriesLoading ? (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                {t('categoriesLoading')}
                              </div>
                            ) : categoryTree.length === 0 ? (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                {t('categoriesError')}
                              </div>
                            ) : (
                              <div className="flex">
                                <div className="w-1/2 border-r max-h-[300px] overflow-y-auto">
                                  {categoryTree.map((parent) => (
                                    <button
                                      key={parent.id}
                                      type="button"
                                      className={cn(
                                        'flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-accent transition-colors text-left',
                                        hoveredParentId === parent.id && 'bg-accent',
                                        categoryId === parent.id && 'font-medium text-primary'
                                      )}
                                      onMouseEnter={() => setHoveredParentId(parent.id)}
                                      onClick={() => {
                                        if (!parent.children?.length) {
                                          handleSelectCategory(parent.id);
                                        }
                                      }}
                                    >
                                      <span className="truncate">{parent.name}</span>
                                      {parent.children?.length ? (
                                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                      ) : null}
                                    </button>
                                  ))}
                                </div>
                                <div className="w-1/2 max-h-[300px] overflow-y-auto">
                                  {hoveredParentChildren.length > 0 ? (
                                    hoveredParentChildren.map((child) => (
                                      <button
                                        key={child.id}
                                        type="button"
                                        className={cn(
                                          'flex w-full items-center px-3 py-2 text-sm hover:bg-accent transition-colors text-left',
                                          categoryId === child.id && 'font-medium text-primary bg-primary/5'
                                        )}
                                        onClick={() => handleSelectCategory(child.id)}
                                      >
                                        <span className="truncate">{child.name}</span>
                                      </button>
                                    ))
                                  ) : (
                                    <div className="p-4 text-center text-xs text-muted-foreground">
                                      {t('categoryNoChildren')}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </PopoverContent>
                        </Popover>
                      </FormControl>
                      <FormMessage>{t('validation.categoryRequired')}</FormMessage>
                    </FormItem>
                  )}
                />


                {/* Slug is auto-generated from name (hidden) */}
              </div>
            </CardContent>
          </Card>

          {/* Description — Rich text editor (TikTok Shop style) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-balance">{t('sections.description')}</CardTitle>
              <CardDescription>{t('sections.descriptionDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={control}
                name="description"
                render={() => (
                  <FormItem>
                    <FormControl>
                      <RichTextEditor
                        content={description || ''}
                        onChange={(html) => setValue('description', html, { shouldValidate: true })}
                        placeholder={t('fields.descriptionPlaceholder')}
                        maxLength={10000}
                      />
                    </FormControl>
                    <FormMessage>{t('validation.descMax')}</FormMessage>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Sales Information (Thông tin bán hàng) — TikTok Shop style */}
          <SalesInformationCard form={form} />

        </div>
      </form>
      </Form>
    </div>
  );
}
