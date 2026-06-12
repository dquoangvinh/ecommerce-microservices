'use client';

import Image from 'next/image';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowUpDown, Copy, History, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Info } from 'lucide-react';
import { isLocalS3Url } from '@/lib/utils';
import type { InventoryItem, Product } from '@/types';

// --- Helpers ---

function getStatusBadge(status: string, t: (key: string) => string) {
  switch (status) {
    case 'IN_STOCK':
      return (
        <Badge variant="default" className="bg-green-600 hover:bg-green-700">
          {t('status.IN_STOCK')}
        </Badge>
      );
    case 'LOW_STOCK':
      return (
        <Badge variant="secondary" className="bg-yellow-600 hover:bg-yellow-700 text-white">
          {t('status.LOW_STOCK')}
        </Badge>
      );
    case 'OUT_OF_STOCK':
      return (
        <Badge variant="destructive">
          {t('status.OUT_OF_STOCK')}
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

// --- Column Definitions Factory ---

export interface InventoryColumnsOptions {
  t: (key: string) => string;
  onAdjustStock: (item: InventoryItem) => void;
  onShowHistory: (item: InventoryItem) => void;
  productMap: Map<string, Product>;
  onCopy: (text: string) => void;
}

export function getInventoryColumns(options: InventoryColumnsOptions): ColumnDef<InventoryItem>[] {
  const { t, onAdjustStock, onShowHistory, productMap, onCopy } = options;

  return [
    // SKU / Product Name (combined column with image)
    {
      id: 'productName',
      accessorKey: 'productId',
      header: t('table.productSku'),
      cell: ({ row }) => {
        const item = row.original;
        const product = productMap.get(item.productId);

        return (
          <div className="flex items-start gap-2.5 max-w-[320px]">
            {/* Product image */}
            <div className="relative h-[42px] w-[42px] shrink-0 overflow-hidden rounded border bg-muted">
              {product?.thumbnailUrl || product?.images?.[0]?.url ? (
                <Image
                  src={product.thumbnailUrl || product.images[0]?.url || ''}
                  alt={product?.name || ''}
                  width={42}
                  height={42}
                  className="h-full w-full object-cover"
                  unoptimized={isLocalS3Url(product.thumbnailUrl || product.images[0]?.url || '')}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Package className="h-5 w-5 text-muted-foreground/50" />
                </div>
              )}
            </div>
            {/* Product info */}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium leading-tight">
                {product?.name || item.productId.slice(0, 12) + '...'}
              </p>
              <div className="group mt-0.5 flex items-center gap-1">
                <span className="truncate text-xs text-muted-foreground">
                  {t('table.skuId')}: {item.sku || item.id.slice(0, 12)}
                </span>
                <button
                  type="button"
                  aria-label="Sao chép SKU"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopy(item.sku || item.id);
                  }}
                  className="shrink-0 rounded text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Copy aria-hidden="true" className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        );
      },
      enableSorting: false,
      size: 240,
    },

    // Total On Hand (sortable)
    {
      accessorKey: 'quantityOnHand',
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          <div className="flex items-center gap-1">
            {t('table.totalOnHand')}
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent>{t('table.tooltipTotalOnHand')}</TooltipContent>
            </Tooltip>
          </div>
          <ArrowUpDown className="ml-1 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="text-right">
          <span className="tabular-nums font-medium">
            {row.original.quantityOnHand}
          </span>
        </div>
      ),
      size: 120,
    },

    // Available (sortable)
    {
      accessorKey: 'quantityAvailable',
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          <div className="flex items-center gap-1">
            {t('table.available')}
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent>{t('table.tooltipAvailableDesc')}</TooltipContent>
            </Tooltip>
          </div>
          <ArrowUpDown className="ml-1 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="text-right">
          <span className={`tabular-nums font-medium ${row.original.quantityAvailable === 0 ? 'text-red-600' : ''}`}>
            {row.original.quantityAvailable}
          </span>
        </div>
      ),
      size: 120,
    },

    // Reserved
    {
      accessorKey: 'quantityReserved',
      header: t('table.reserved'),
      cell: ({ row }) => (
        <div className="text-right">
          <span className="tabular-nums text-muted-foreground">
            {row.original.quantityReserved}
          </span>
        </div>
      ),
      enableSorting: false,
      size: 100,
    },

    // Status
    {
      accessorKey: 'status',
      header: t('table.status'),
      cell: ({ row }) => getStatusBadge(row.original.status, t),
      enableSorting: false,
      size: 120,
    },

    // Actions
    {
      id: 'actions',
      header: t('table.actions'),
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => onAdjustStock(row.original)}
          >
            {t('table.adjust')}
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onShowHistory(row.original)}
                aria-label={t('table.history')}
              >
                <History className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('table.history')}</TooltipContent>
          </Tooltip>
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      size: 140,
    },
  ];
}
