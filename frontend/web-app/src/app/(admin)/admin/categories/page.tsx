'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';

// shadcn/ui components
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import {
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  FolderTree,
  RefreshCw,
  ChevronRight,
  Layers,
  CheckCircle,
  Package,
  GitBranch,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Category, CreateCategoryRequest } from '@/types';
import { adminCategoriesApi } from '@/lib/api/products';

// --- Types ---

interface CategoryFormData {
  name: string;
  description: string;
  imageUrl: string;
  parentId: string;
  sortOrder: number;
  active: boolean;
}

const initialFormData: CategoryFormData = {
  name: '',
  description: '',
  imageUrl: '',
  parentId: '',
  sortOrder: 0,
  active: true,
};

const STATUS_TABS = ['all', 'active', 'inactive'] as const;

// --- Component ---

export default function AdminCategoriesPage() {
  const { data: session } = useSession();
  const t = useTranslations('admin.categories');
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dialog states
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);

  // Form state
  const [formData, setFormData] = useState<CategoryFormData>(initialFormData);

  // Filters
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const token = session?.accessToken;

  const fetchCategories = useCallback(async () => {
    if (!token) return;
    setIsFetching(true);

    try {
      const response = await adminCategoriesApi.getAll(token);
      if (response.data) {
        setCategories(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
      toast.error(t('toast.fetchFailed'));
      setCategories([]);
    } finally {
      setIsLoading(false);
      setIsFetching(false);
    }
  }, [token]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Computed stats
  const stats = useMemo(() => {
    const total = categories.length;
    const active = categories.filter((c) => c.active).length;
    const totalProducts = categories.reduce((sum, c) => sum + (c.productCount ?? 0), 0);
    const root = categories.filter((c) => !c.parentId).length;
    return { total, active, totalProducts, root };
  }, [categories]);

  // Filter categories based on search and status
  const filteredCategories = categories.filter((category) => {
    const matchesKeyword = !keyword ||
      category.name.toLowerCase().includes(keyword.toLowerCase()) ||
      category.slug.toLowerCase().includes(keyword.toLowerCase());

    const matchesStatus = statusFilter === 'all' ||
      (statusFilter === 'active' && category.active) ||
      (statusFilter === 'inactive' && !category.active);

    return matchesKeyword && matchesStatus;
  });

  // Get parent categories (root categories)
  const parentCategories = categories.filter((c) => !c.parentId);

  // Get parent name helper
  const getParentName = (parentId?: string) => {
    if (!parentId) return null;
    const parent = categories.find((c) => c.id === parentId);
    return parent?.name;
  };

  const handleOpenCreateDialog = () => {
    setEditingCategory(null);
    setFormData(initialFormData);
    setFormDialogOpen(true);
  };

  const handleOpenEditDialog = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || '',
      imageUrl: category.imageUrl || '',
      parentId: category.parentId || '',
      sortOrder: category.sortOrder || 0,
      active: category.active,
    });
    setFormDialogOpen(true);
  };

  const handleCloseFormDialog = () => {
    setFormDialogOpen(false);
    setEditingCategory(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error(t('form.nameRequired'));
      return;
    }

    setIsSubmitting(true);

    try {
      const requestData: CreateCategoryRequest = {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        imageUrl: formData.imageUrl.trim() || undefined,
        parentId: formData.parentId || undefined,
        sortOrder: formData.sortOrder,
        active: formData.active,
      };

      if (editingCategory) {
        await adminCategoriesApi.update(editingCategory.id, requestData, token);
        toast.success(t('toast.updated'));
      } else {
        await adminCategoriesApi.create(requestData, token);
        toast.success(t('toast.created'));
      }

      handleCloseFormDialog();
      fetchCategories();
    } catch (error) {
      console.error('Failed to save category:', error);
      toast.error(editingCategory ? t('toast.updateFailed') : t('toast.createFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!categoryToDelete) return;

    try {
      await adminCategoriesApi.delete(categoryToDelete.id, token);
      toast.success(t('toast.deleted'));
      fetchCategories();
    } catch (error: unknown) {
      console.error('Failed to delete category:', error);
      const message = (error as { data?: { message?: string } })?.data?.message || t('toast.deleteFailed');
      toast.error(message);
    }
    setDeleteDialogOpen(false);
    setCategoryToDelete(null);
  };

  const handleOpenDeleteDialog = (category: Category) => {
    setCategoryToDelete(category);
    setDeleteDialogOpen(true);
  };

  // --- Loading skeleton ---

  if (isLoading) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            <Skeleton className="h-4 w-48 mb-4" />
            <div className="flex items-center justify-between">
              <div>
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-64 mt-2" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-9 w-24" />
                <Skeleton className="h-9 w-32" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 px-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-32 mt-1" />
                </CardHeader>
                <CardFooter>
                  <Skeleton className="h-4 w-40" />
                </CardFooter>
              </Card>
            ))}
          </div>
          <div className="px-4 lg:px-6">
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="px-4 lg:px-6">
            <Card>
              <CardContent className="pt-6">
                <Skeleton className="h-10 w-full mb-4" />
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // --- Render ---

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Breadcrumb */}
        <div className="px-4 lg:px-6">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/admin/dashboard">{t('breadcrumb.dashboard')}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t('breadcrumb.categories')}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Page Header */}
        <div className="flex items-center justify-between px-4 lg:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCategories()}
              disabled={isFetching}
            >
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
              {t('actions.refresh')}
            </Button>
            <Button size="sm" onClick={handleOpenCreateDialog}>
              <Plus className="h-4 w-4" />
              {t('actions.add')}
            </Button>
          </div>
        </div>

        {/* KPI Stats Cards */}
        <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4 lg:px-6">
          {([
            {
              nameKey: 'totalCategories',
              value: stats.total,
              Icon: Layers,
              descKey: 'totalCategoriesDesc',
            },
            {
              nameKey: 'activeCategories',
              value: stats.active,
              Icon: CheckCircle,
              descKey: 'activeCategoriesDesc',
            },
            {
              nameKey: 'totalProducts',
              value: stats.totalProducts,
              Icon: Package,
              descKey: 'totalProductsDesc',
            },
            {
              nameKey: 'rootCategories',
              value: stats.root,
              Icon: GitBranch,
              descKey: 'rootCategoriesDesc',
            },
          ] as const).map((card) => (
            <Card key={card.nameKey} className="@container/card">
              <CardHeader>
                <CardDescription>{t(`stats.${card.nameKey}`)}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                  {new Intl.NumberFormat('vi-VN').format(card.value)}
                </CardTitle>
                <CardAction>
                  <Badge variant="outline">
                    <card.Icon className="h-3 w-3" />
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardFooter className="flex-col items-start gap-1.5 text-sm">
                <div className="line-clamp-1 flex gap-2 font-medium">
                  {new Intl.NumberFormat('vi-VN').format(card.value)} {t(`stats.${card.nameKey}`).toLowerCase()}
                </div>
                <div className="text-muted-foreground">
                  {t(`stats.${card.descKey}`)}
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Status Tabs */}
        <div className="px-4 lg:px-6 overflow-x-auto">
          <Tabs
            value={statusFilter}
            onValueChange={setStatusFilter}
          >
            <TabsList>
              {STATUS_TABS.map((tab) => (
                <TabsTrigger key={tab} value={tab}>
                  {t(`tabs.${tab}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {/* Table */}
        <div className={cn('px-4 lg:px-6 transition-opacity', isFetching && 'opacity-50 pointer-events-none')}>
          {/* Filter toolbar */}
          <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('search.placeholder')}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="h-8 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
                <TableRow>
                    <TableHead className="w-16 pl-4">{t('table.image')}</TableHead>
                    <TableHead>{t('table.name')}</TableHead>
                    <TableHead>{t('table.slug')}</TableHead>
                    <TableHead>{t('table.parent')}</TableHead>
                    <TableHead className="text-center">{t('table.products')}</TableHead>
                    <TableHead className="text-center">{t('table.order')}</TableHead>
                    <TableHead className="text-center">{t('table.status')}</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCategories.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <FolderTree className="mx-auto h-12 w-12 text-muted-foreground/50" />
                        <p className="mt-2 text-muted-foreground">{t('table.noCategories')}</p>
                        <Button variant="link" className="mt-2" onClick={handleOpenCreateDialog}>
                          {t('table.addFirst')}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCategories.map((category) => {
                      const parentName = getParentName(category.parentId);

                      return (
                        <TableRow key={category.id}>
                          <TableCell className="pl-4">
                            <div className="relative h-10 w-10 rounded-md overflow-hidden bg-muted">
                              {category.imageUrl ? (
                                <Image
                                  src={category.imageUrl}
                                  alt={category.name}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center">
                                  <FolderTree className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {parentName && (
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="font-medium">{category.name}</span>
                            </div>
                            {category.description && (
                              <p className="text-sm text-muted-foreground truncate max-w-xs">
                                {category.description}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-sm text-muted-foreground">
                            {category.slug}
                          </TableCell>
                          <TableCell>
                            {parentName ? (
                              <Badge variant="outline">{parentName}</Badge>
                            ) : (
                              <span className="text-muted-foreground">{t('noParent')}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="secondary">
                              {category.productCount ?? 0}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center tabular-nums">
                            {category.sortOrder ?? 0}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={category.active ? 'default' : 'secondary'}>
                              {category.active ? t('status.active') : t('status.inactive')}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleOpenEditDialog(category)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  {t('actions.edit')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => handleOpenDeleteDialog(category)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  {t('actions.delete')}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
        </div>
      </div>

      {/* Create/Edit Category Dialog */}
      <Dialog open={formDialogOpen} onOpenChange={setFormDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? t('form.editTitle') : t('form.createTitle')}
            </DialogTitle>
            <DialogDescription>
              {editingCategory ? t('form.editDesc') : t('form.createDesc')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <label htmlFor="name" className="text-sm font-medium">{t('form.name')} *</label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={t('form.namePlaceholder')}
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="description" className="text-sm font-medium">{t('form.description')}</label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={t('form.descriptionPlaceholder')}
                  rows={3}
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="imageUrl" className="text-sm font-medium">{t('form.imageUrl')}</label>
                <Input
                  id="imageUrl"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  placeholder={t('form.imageUrlPlaceholder')}
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="parentId" className="text-sm font-medium">{t('form.parentCategory')}</label>
                <Select
                  value={formData.parentId || '_none'}
                  onValueChange={(value) => setFormData({ ...formData, parentId: value === '_none' ? '' : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t('form.parentNone')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">{t('form.parentNone')}</SelectItem>
                    {parentCategories
                      .filter((c) => c.id !== editingCategory?.id)
                      .map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <label htmlFor="sortOrder" className="text-sm font-medium">{t('form.sortOrder')}</label>
                <Input
                  id="sortOrder"
                  type="number"
                  value={formData.sortOrder}
                  onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })}
                  placeholder="0"
                />
              </div>
              <div className="flex items-center justify-between">
                <label htmlFor="active" className="text-sm font-medium">{t('form.active')}</label>
                <Switch
                  id="active"
                  checked={formData.active}
                  onCheckedChange={(checked) => setFormData({ ...formData, active: checked })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseFormDialog}>
                {t('form.cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('form.saving') : editingCategory ? t('form.update') : t('form.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteDialog.description', { name: categoryToDelete?.name ?? '' })}
              {categoryToDelete?.productCount && categoryToDelete.productCount > 0 && (
                <span className="block mt-2 text-destructive">
                  {t('deleteDialog.warning', { count: categoryToDelete.productCount })}
                </span>
              )}
              {' '}{t('deleteDialog.irreversible')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              {t('deleteDialog.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
