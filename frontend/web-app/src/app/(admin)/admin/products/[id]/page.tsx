'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import dynamic from 'next/dynamic';

const RichTextEditor = dynamic(
  () => import('@/components/admin/products/rich-text-editor').then((m) => m.RichTextEditor),
  { ssr: false, loading: () => <div className="h-[260px] rounded-md border motion-safe:animate-pulse bg-muted" /> }
);
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  ArrowLeft,
  ChevronRight,
  ChevronsUpDown,
  ImagePlus,
  Link2,
  Loader2,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Product, Category } from '@/types';
import { adminProductsApi, categoriesApi } from '@/lib/api/products';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { SalesInformationCard } from '@/components/admin/products/sales-information-card';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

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

const MAX_IMAGES = 9;

function CharCounter({
  count,
  max,
  t,
}: {
  count: number;
  max: number;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const ratio = count / max;
  return (
    <span
      className={cn(
        'text-xs tabular-nums',
        ratio >= 1
          ? 'text-destructive'
          : ratio >= 0.8
            ? 'text-amber-500'
            : 'text-muted-foreground'
      )}
    >
      {t('charCounter', { count, max })}
    </span>
  );
}

// Image slot for upload grid (TikTok Shop / Shopee style)
function ImageSlot({
  image,
  isMainSlot,
  onRemove,
  onSetPrimary,
  onUploadClick,
  uploadPercent,
  t,
}: {
  image?: { url: string; altText?: string; primary: boolean };
  isMainSlot: boolean;
  onRemove: () => void;
  onSetPrimary: () => void;
  onUploadClick: () => void;
  uploadPercent?: number;
  t: (key: string) => string;
}) {
  const [imgError, setImgError] = useState(false);
  const hasImage = image?.url && !imgError;
  const isUploading = uploadPercent !== undefined;

  return (
    <div
      className={cn(
        'group relative rounded-lg border-2 overflow-hidden transition-colors aspect-square',
        hasImage
          ? image.primary
            ? 'border-primary ring-2 ring-primary/20'
            : 'border-transparent hover:border-muted-foreground/40'
          : 'border-dashed border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50 cursor-pointer',
        isUploading && 'pointer-events-none'
      )}
      onClick={!hasImage && !isUploading ? onUploadClick : undefined}
    >
      {hasImage ? (
        <>
          <Image
            src={image.url}
            alt={image.altText || ''}
            fill
            className="object-cover"
            unoptimized
            onError={() => setImgError(true)}
          />
          {/* Hover overlay */}
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSetPrimary(); }}
              className="rounded-full bg-white/90 p-1.5 hover:bg-white transition-colors"
              title={t('images.primaryImage')}
              aria-label={t('images.primaryImage')}
            >
              <Star className={cn('h-3.5 w-3.5', image.primary ? 'fill-amber-500 text-amber-500' : 'text-gray-600')} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onRemove(); }}
              className="rounded-full bg-white/90 p-1.5 hover:bg-white transition-colors"
              title={t('images.remove')}
              aria-label={t('images.remove')}
            >
              <X className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
            </button>
          </div>
          {/* Primary badge */}
          {image.primary && (
            <span className="absolute top-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
              {t('images.primaryImage')}
            </span>
          )}
        </>
      ) : isUploading ? (
        <div className="flex flex-col items-center justify-center h-full gap-2 px-3">
          <Loader2 className="h-5 w-5 motion-safe:animate-spin text-primary" aria-hidden="true" />
          <div className="w-full">
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
          </div>
          <span className="text-[10px] text-muted-foreground tabular-nums">{uploadPercent}%</span>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full gap-1.5">
          {isMainSlot ? (
            <>
              <Upload className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
              <span className="text-xs text-muted-foreground/60 text-center px-2">
                {t('images.uploadMainImage')}
              </span>
            </>
          ) : (
            <ImagePlus className="h-5 w-5 text-muted-foreground/30" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
}

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const t = useTranslations('admin.products.form');
  const [product, setProduct] = useState<Product | null>(null);
  const [categoryTree, setCategoryTree] = useState<Category[]>([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [hoveredParentId, setHoveredParentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  const productId = params.id as string;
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

  const { register, handleSubmit, control, setValue, watch, reset, formState: { errors, isDirty } } = form;

  const { append, remove } = useFieldArray({
    control,
    name: 'images',
  });

  const name = watch('name');
  const categoryId = watch('categoryId');
  const description = watch('description');
  const images = watch('images');
  const status = watch('status');

  useUnsavedChanges(isDirty);

  const fetchProduct = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const response = await adminProductsApi.getById(productId, token!);
      if (response.data) {
        setProduct(response.data);
        const p = response.data;
        const validStatuses = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;
        const formStatus = validStatuses.includes(p.status as any)
          ? (p.status as (typeof validStatuses)[number])
          : 'ACTIVE';
        // Determine if product has variants
        const productHasVariants = !!(p.variantOptions?.length && p.variants?.length);

        reset({
          name: p.name,
          slug: p.slug,
          sku: p.sku || '',
          description: p.description || '',
          price: p.price,
          compareAtPrice: p.compareAtPrice || undefined,
          status: formStatus,
          featured: p.featured,
          categoryId: p.categories?.[0]?.id || '',
          stockQuantity: p.stockQuantity || 0,
          images:
            p.images?.map((img, i) => ({
              url: img.url,
              altText: img.altText || '',
              sortOrder: i,
              primary: img.primary || i === 0,
            })) || [],
          hasVariants: productHasVariants,
          variantOptions: productHasVariants
            ? p.variantOptions!.map((opt: { name: string; displayOrder?: number; values?: Array<string | { value: string }> }, i: number) => ({
                name: opt.name,
                displayOrder: opt.displayOrder ?? i,
                values: opt.values?.map((v: string | { value: string }) => (typeof v === 'string' ? v : v.value)) || [],
              }))
            : [],
          variants: productHasVariants
            ? p.variants!.map((v: { price?: number; compareAtPrice?: number; sku?: string; imageUrl?: string; isDefault?: boolean; sortOrder?: number; optionValues?: Record<string, string> }, i: number) => ({
                price: v.price || 0,
                compareAtPrice: v.compareAtPrice || undefined,
                sku: v.sku || '',
                imageUrl: v.imageUrl || '',
                defaultVariant: v.isDefault || false,
                sortOrder: v.sortOrder ?? i,
                optionValues: v.optionValues || {},
              }))
            : [],
        });
      }
    } catch (error) {
      console.error('Failed to fetch product:', error);
      toast.error(t('fetchError'));
    } finally {
      setIsLoading(false);
    }
  }, [productId, token, reset]);

  const fetchCategories = useCallback(async () => {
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
  }, [t]);

  useEffect(() => {
    fetchProduct();
    fetchCategories();
  }, [fetchProduct, fetchCategories]);

  const onSubmit = async (data: ProductFormData) => {
    setIsSubmitting(true);
    try {
      const { categoryId: catId, hasVariants, ...rest } = data;
      const payload: Record<string, unknown> = { ...rest, categoryIds: [catId] };

      if (hasVariants && data.variants?.length) {
        // Set product price to min variant price for listing/sorting
        const minPrice = Math.min(...data.variants.map((v) => v.price).filter((p) => p > 0));
        payload.price = minPrice || 0;
        payload.variantOptions = data.variantOptions;
        payload.variants = data.variants;
        delete payload.sku;
        delete payload.stockQuantity;
      } else {
        delete payload.variantOptions;
        delete payload.variants;
      }

      await adminProductsApi.update(productId, payload, token!);
      toast.success(t('toast.updateSuccess'));
      router.push('/admin/products');
    } catch (error) {
      console.error('Failed to update product:', error);
      toast.error(t('toast.updateError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await adminProductsApi.delete(productId, token!);
      toast.success(t('toast.deleteSuccess'));
      router.push('/admin/products');
    } catch (error) {
      console.error('Failed to delete product:', error);
      toast.error(t('toast.deleteError'));
    } finally {
      setIsDeleting(false);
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
    setValue('categoryId', id, { shouldDirty: true, shouldValidate: true });
    setCategoryOpen(false);
  };

  const handleSetPrimaryImage = (index: number) => {
    images?.forEach((_, i) => {
      setValue(`images.${i}.primary`, i === index, { shouldDirty: true });
    });
  };

  const handleRemoveImage = (index: number) => {
    const wasPrimary = images?.[index]?.primary;
    remove(index);
    if (wasPrimary && (images?.length || 0) > 1) {
      setTimeout(() => setValue(`images.${0}.primary`, true, { shouldDirty: true }), 0);
    }
  };

  // Upload files — presign endpoint removed, use "Add URL" instead
  const handleUploadFiles = useCallback(async (_files: FileList | File[]) => {
    toast.info('Tải tệp bị vô hiệu hóa — vui lòng sử dụng "Thêm URL hình ảnh" thay thế.');
  }, []);

  const handleAddImageUrl = () => {
    const url = urlInputRef.current?.value?.trim();
    if (!url) return;
    try {
      new URL(url);
    } catch {
      toast.error(t('validation.imageUrlInvalid'));
      return;
    }
    if ((images?.length || 0) >= MAX_IMAGES) return;
    append({
      url,
      altText: '',
      sortOrder: images?.length || 0,
      primary: (images?.length || 0) === 0,
    });
    if (urlInputRef.current) urlInputRef.current.value = '';
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) handleUploadFiles(files);
  }, [handleUploadFiles]);

  const isUploading = Object.keys(uploadProgress).length > 0;

  if (isLoading) {
    return (
      <div className="@container/main flex flex-1 flex-col">
        <div className="border-b px-4 lg:px-6 py-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8" />
            <Skeleton className="h-6 w-48" />
          </div>
        </div>
        <div className="space-y-6 px-4 lg:px-6 py-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col items-center justify-center py-12 px-4 lg:px-6">
          <h2 className="text-2xl font-bold text-balance">{t('productNotFound')}</h2>
          <p className="text-muted-foreground mt-2">
            {t('productNotFoundDesc')}
          </p>
          <Link href="/admin/products" className="mt-4">
            <Button>{t('backToProducts')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="@container/main flex flex-1 flex-col">
      <Form {...form}>
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Sticky Top Header Bar */}
        <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="flex items-center justify-between px-4 lg:px-6 py-3">
            <div className="flex items-center gap-3">
              <Link href="/admin/products">
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={t('backToProducts')}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg font-semibold text-balance">
                  {t('editTitle')}
                </h1>
                <p className="text-xs text-muted-foreground">{product.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={isDeleting}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {t('actions.delete')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="overscroll-contain">
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {t('deleteConfirm.title')}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('deleteConfirm.description')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>
                      {t('deleteConfirm.cancel')}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={handleDelete}
                    >
                      {isDeleting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                          {t('actions.deleting')}
                        </>
                      ) : (
                        t('deleteConfirm.confirm')
                      )}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button
                type="submit"
                disabled={isSubmitting || isUploading || !isDirty}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                    {t('actions.saving')}
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" aria-hidden="true" />
                    {t('actions.save')}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Main Content — Single column, no sidebar */}
        <div className="space-y-6 px-4 lg:px-6 py-6">
          {/* Basic Information (includes Images, Name, Category, SKU — TikTok Shop style) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-balance">{t('sections.basicInfo')}</CardTitle>
              <CardDescription>{t('sections.basicInfoDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Images */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">
                      {t('sections.images')}
                    </label>
                    <span className="text-xs text-muted-foreground">
                      {t('images.gridHint')}
                    </span>
                  </div>
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    {/* Image grid: 1 large primary + 8 small slots */}
                    <div className={cn(
                      'flex gap-3 rounded-lg p-3 transition-colors',
                      isDragging && 'bg-primary/5 ring-2 ring-primary/30 ring-dashed'
                    )}>
                      {/* Main image slot — larger */}
                      <div className="w-1/3 shrink-0">
                        <ImageSlot
                          image={images?.[0]}
                          isMainSlot
                          onRemove={() => handleRemoveImage(0)}
                          onSetPrimary={() => handleSetPrimaryImage(0)}
                          onUploadClick={() => fileInputRef.current?.click()}
                          t={t}
                        />
                      </div>
                      {/* Secondary image slots — 4×2 grid */}
                      <div className="grid grid-cols-4 gap-2 flex-1">
                        {Array.from({ length: 8 }).map((_, i) => {
                          const slotIndex = i + 1;
                          const image = images?.[slotIndex];
                          return (
                            <ImageSlot
                              key={slotIndex}
                              image={image}
                              isMainSlot={false}
                              onRemove={() => handleRemoveImage(slotIndex)}
                              onSetPrimary={() => handleSetPrimaryImage(slotIndex)}
                              onUploadClick={() => fileInputRef.current?.click()}
                              t={t}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Hidden file input */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ALLOWED_TYPES.join(',')}
                      multiple
                      className="hidden"
                      name="product-images"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          handleUploadFiles(e.target.files);
                          e.target.value = '';
                        }
                      }}
                    />

                    {/* URL input (collapsible) */}
                    <div className="mt-3">
                      {showUrlInput ? (
                        <div className="flex gap-2">
                          <Input
                            ref={urlInputRef}
                            placeholder={t('images.imageUrlPlaceholder')}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddImageUrl();
                              }
                            }}
                            name="image-url"
                            autoComplete="url"
                          />
                          <Button type="button" variant="outline" onClick={handleAddImageUrl}>
                            <ImagePlus className="mr-2 h-4 w-4" aria-hidden="true" />
                            {t('images.addImage')}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setShowUrlInput(false)}
                            aria-label={t('images.remove')}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowUrlInput(true)}
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                        >
                          <Link2 className="h-3 w-3" aria-hidden="true" />
                          {t('images.orInputUrl')}
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-muted-foreground">
                      {t('images.dropzoneHint')}
                    </p>
                  </div>
                </div>

                <hr className="border-border" />
                {/* Product Name */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium" htmlFor="name">
                      {t('fields.name')} *
                    </label>
                    <CharCounter count={name?.length || 0} max={200} t={t} />
                  </div>
                  <Input
                    id="name"
                    {...register('name')}
                    placeholder={t('fields.namePlaceholder')}
                    autoComplete="off"
                  />
                  {errors.name && (
                    <p className="text-sm text-destructive">
                      {t('validation.nameRequired')}
                    </p>
                  )}
                </div>

                {/* Category — Cascader (TikTok Shop style, single-select) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {t('sections.categories')} *
                  </label>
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
                    <PopoverContent className="w-[480px] p-0" align="start">
                      {isCategoriesLoading ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">
                          {t('categoriesLoading')}
                        </div>
                      ) : (
                        <div className="flex">
                          {/* Left column — parent categories */}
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
                          {/* Right column — child categories */}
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
                  {errors.categoryId && (
                    <p className="text-sm text-destructive">
                      {t('validation.categoryRequired')}
                    </p>
                  )}
                </div>

                {/* Status + Featured (edit only) */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor="status">
                      {t('fields.status')}
                    </label>
                    <Select
                      value={status}
                      onValueChange={(value) =>
                        setValue('status', value as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED', { shouldDirty: true })
                      }
                      name="status"
                    >
                      <SelectTrigger id="status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ACTIVE">
                          {t('fields.statusOptions.ACTIVE')}
                        </SelectItem>
                        <SelectItem value="INACTIVE">
                          {t('fields.statusOptions.INACTIVE')}
                        </SelectItem>
                        <SelectItem value="ARCHIVED">
                          {t('fields.statusOptions.ARCHIVED')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border px-4 py-3 self-end">
                    <label className="text-sm font-medium" htmlFor="featured">
                      {t('fields.featured')}
                    </label>
                    <Switch
                      id="featured"
                      checked={watch('featured')}
                      onCheckedChange={(checked) =>
                        setValue('featured', checked, { shouldDirty: true })
                      }
                    />
                  </div>
                </div>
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
              <RichTextEditor
                content={description || ''}
                onChange={(html) => setValue('description', html, { shouldDirty: true, shouldValidate: true })}
                placeholder={t('fields.descriptionPlaceholder')}
                maxLength={10000}
              />
              {errors.description && (
                <p className="mt-2 text-sm text-destructive">
                  {t('validation.descMax')}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Sales Information (Pricing + Variants + Inventory) */}
          <SalesInformationCard form={form} />

          {/* Product Info (metadata) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-balance">{t('productInfo')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('productInfoId')}:</span>
                  <span className="font-mono text-xs">{product.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('productInfoCreated')}:</span>
                  <span>
                    {new Date(product.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('productInfoUpdated')}:</span>
                  <span>
                    {new Date(product.updatedAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
                {product.averageRating !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('productInfoRating')}:</span>
                    <span className="tabular-nums">
                      {product.averageRating} ({product.reviewCount} {t('productInfoReviews')})
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
      </Form>
    </div>
  );
}
