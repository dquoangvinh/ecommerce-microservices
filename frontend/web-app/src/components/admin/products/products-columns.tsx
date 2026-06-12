'use client';

import Link from 'next/link';
import Image from 'next/image';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Eye,
  MoreHorizontal,
  Pencil,
  Trash2,
  Package,
  Archive,
  CheckCircle,
  XCircle,
  ArrowUpDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn, badgeClasses, isLocalS3Url } from '@/lib/utils';
import type { Product } from '@/types';

export type EditableProductStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

// --- Helpers ---

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  ACTIVE: { label: 'Đang bán', variant: 'default' },
  INACTIVE: { label: 'Ngừng bán', variant: 'secondary' },
  ARCHIVED: { label: 'Lưu trữ', variant: 'destructive' },
};

// --- Actions Cell ---

interface ActionsCellProps {
  product: Product;
  onStatusChange: (id: string, status: EditableProductStatus) => void;
  onDelete: (id: string) => void;
}

function ActionsCell({ product, onStatusChange, onDelete }: ActionsCellProps) {
  const status = (product.status || 'ACTIVE') as EditableProductStatus;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Thao tác">
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/products/${product.slug}`}>
            <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
            Xem
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/admin/products/${product.id}`}>
            <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
            Sửa
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {status !== 'ACTIVE' && (
          <DropdownMenuItem onClick={() => onStatusChange(product.id, 'ACTIVE')}>
            <CheckCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            Kích hoạt
          </DropdownMenuItem>
        )}
        {status !== 'INACTIVE' && (
          <DropdownMenuItem onClick={() => onStatusChange(product.id, 'INACTIVE')}>
            <XCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            Ngừng bán
          </DropdownMenuItem>
        )}
        {status !== 'ARCHIVED' && (
          <DropdownMenuItem onClick={() => onStatusChange(product.id, 'ARCHIVED')}>
            <Archive className="mr-2 h-4 w-4" aria-hidden="true" />
            Lưu trữ
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive"
          onClick={() => onDelete(product.id)}
        >
          <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
          Xóa
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// --- Column Definitions Factory ---

export interface ProductsColumnsOptions {
  onStatusChange: (id: string, status: EditableProductStatus) => void;
  onDelete: (id: string) => void;
  stockMap: Map<string, number>;
  t: (key: string) => string;
}

export function getProductsColumns(options: ProductsColumnsOptions): ColumnDef<Product>[] {
  const { onStatusChange, onDelete, stockMap, t } = options;

  return [
    // Image
    {
      id: 'image',
      header: t('headers.image'),
      cell: ({ row }) => {
        const product = row.original;
        const primaryImage = product.images?.find((img) => img.primary) || product.images?.[0];
        const imageUrl = primaryImage?.url;

        return (
          <div className="relative h-12 w-12 rounded-md overflow-hidden bg-muted flex items-center justify-center">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={product.name}
                fill
                className="object-cover"
                sizes="48px"
                unoptimized={isLocalS3Url(imageUrl)}
              />
            ) : (
              <Package className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
        );
      },
      enableSorting: false,
      enableHiding: false,
      size: 64,
    },

    // Name
    {
      accessorKey: 'name',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          {t('headers.product')}
          <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
        </Button>
      ),
      cell: ({ row }) => {
        const product = row.original;
        return (
          <div className="flex items-center gap-2 max-w-[300px]">
            <Link
              href={`/admin/products/${product.id}`}
              className="font-medium hover:underline truncate"
            >
              {product.name}
            </Link>
            {product.featured && (
              <span className={cn(badgeClasses('secondary'), 'shrink-0')}>
                Nổi bật
              </span>
            )}
          </div>
        );
      },
    },

    // SKU
    {
      accessorKey: 'sku',
      header: t('headers.sku'),
      cell: ({ row }) => (
        <span className="font-mono text-sm truncate max-w-[140px] block">
          {row.getValue('sku')}
        </span>
      ),
      enableSorting: false,
    },

    // Category
    {
      id: 'category',
      header: t('headers.category'),
      cell: ({ row }) => {
        const categories = row.original.categories;
        return <span>{categories?.[0]?.name || '-'}</span>;
      },
      enableSorting: false,
    },

    // Price
    {
      accessorKey: 'price',
      header: ({ column }) => (
        <div className="text-right">
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            {t('headers.price')}
            <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
      cell: ({ row }) => {
        const product = row.original;
        return (
          <div className="text-right">
            <div className="font-medium">{formatCurrency(product.price)}</div>
            {product.compareAtPrice && (
              <div className="text-sm text-muted-foreground line-through">
                {formatCurrency(product.compareAtPrice)}
              </div>
            )}
          </div>
        );
      },
    },

    // Stock (from stockMap)
    {
      id: 'stock',
      header: () => <div className="text-center">{t('headers.stock')}</div>,
      cell: ({ row }) => {
        const product = row.original;
        const stock = stockMap.get(product.id);

        return (
          <div className="text-center">
            {stock !== undefined ? (
              <Badge variant={stock > 0 ? 'default' : 'destructive'} className={stock > 0 ? 'bg-green-600 hover:bg-green-700' : ''}>
                {stock}
              </Badge>
            ) : (
              <Badge variant="secondary">N/A</Badge>
            )}
          </div>
        );
      },
      enableSorting: false,
    },

    // Status
    {
      accessorKey: 'status',
      header: () => <div className="text-center">{t('headers.status')}</div>,
      cell: ({ row }) => {
        const status = (row.getValue('status') as string) || 'ACTIVE';
        const cfg = statusConfig[status] || statusConfig.ACTIVE;
        return (
          <div className="text-center">
            <Badge variant={cfg.variant} className={status === 'ACTIVE' ? 'bg-green-600 hover:bg-green-700' : ''}>
              {cfg.label}
            </Badge>
          </div>
        );
      },
      enableSorting: false,
    },

    // Actions
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <ActionsCell
          product={row.original}
          onStatusChange={onStatusChange}
          onDelete={onDelete}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 48,
    },
  ];
}
