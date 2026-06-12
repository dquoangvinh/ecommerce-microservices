'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { ChevronLeft, ChevronRight, Copy, History, Link2, User } from 'lucide-react';
import { useStockMovements } from '@/hooks/use-inventory';
import type { InventoryItem, StockMovement, StockMovementType } from '@/types';

interface StockMovementSheetProps {
  item: InventoryItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PAGE_SIZE = 20;

// Badge color per MovementType. Preserves semantic meaning:
// green = stock increase, red = stock decrease, amber = manual adjust,
// sky = warehouse transfer, blue = saga reservation lifecycle.
const MOVEMENT_TYPE_STYLES: Record<StockMovementType, string> = {
  STOCK_IN: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  STOCK_OUT: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  ADJUSTMENT_PLUS: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  ADJUSTMENT_MINUS: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  TRANSFER_IN: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  TRANSFER_OUT: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  RETURN: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  DAMAGED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  EXPIRED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  RESERVED: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  RELEASED: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
};

function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFullDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function truncateUuid(id: string | undefined): string {
  if (!id) return '';
  return id.slice(0, 8);
}

export function StockMovementSheet({ item, open, onOpenChange }: StockMovementSheetProps) {
  const t = useTranslations('admin.inventory.history');
  const [page, setPage] = useState(0);

  const { data, isLoading, isError } = useStockMovements(
    item?.id,
    page,
    PAGE_SIZE,
  );

  const movements = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;

  // Reset to page 0 when sheet closes so next open starts fresh
  const handleOpenChange = (next: boolean) => {
    if (!next) setPage(0);
    onOpenChange(next);
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto overscroll-contain">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            {t('title')}
          </SheetTitle>
          <SheetDescription>
            {item?.sku ? (
              <>
                <span className="font-mono text-xs">{item.sku}</span>
                {totalElements > 0 && (
                  <span className="ml-2 text-muted-foreground">
                    · {t('totalRecords', { count: totalElements })}
                  </span>
                )}
              </>
            ) : (
              t('subtitle')
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6">
          {isLoading && (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          )}

          {isError && (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
              {t('error')}
            </div>
          )}

          {!isLoading && !isError && movements.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground">
              <History className="h-10 w-10 opacity-30" />
              <p className="text-sm">{t('empty')}</p>
            </div>
          )}

          {!isLoading && !isError && movements.length > 0 && (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">{t('colTime')}</TableHead>
                    <TableHead className="w-[110px]">{t('colType')}</TableHead>
                    <TableHead className="w-[70px] text-right">{t('colDelta')}</TableHead>
                    <TableHead className="w-[90px] text-right">{t('colStock')}</TableHead>
                    <TableHead>{t('colNotes')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => (
                    <MovementRow key={m.id} movement={m} />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t pt-4">
            <span className="text-xs text-muted-foreground">
              {t('pageOf', { current: page + 1, total: totalPages })}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                {t('prev')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('next')}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

interface MovementRowProps {
  movement: StockMovement;
}

function MovementRow({ movement: m }: MovementRowProps) {
  const tMovement = useTranslations('admin.inventory.adjustment.movementTypes');
  const delta = m.quantityAfter - m.quantityBefore;
  const isPositive = delta > 0;
  const deltaStr = isPositive ? `+${delta}` : String(delta);
  const deltaColor =
    isPositive ? 'text-green-600' : delta < 0 ? 'text-red-600' : 'text-muted-foreground';

  const copyToClipboard = (value: string, label: string) => {
    navigator.clipboard.writeText(value).then(() => {
      toast.success(`${label} đã sao chép`);
    });
  };

  return (
    <TableRow>
      {/* Time: short format with full on tooltip */}
      <TableCell className="text-xs text-muted-foreground">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="cursor-default tabular-nums">
              {formatShortDateTime(m.createdAt)}
            </span>
          </TooltipTrigger>
          <TooltipContent>{formatFullDateTime(m.createdAt)}</TooltipContent>
        </Tooltip>
      </TableCell>

      {/* MovementType badge */}
      <TableCell>
        <Badge
          variant="outline"
          className={`border-0 text-xs ${MOVEMENT_TYPE_STYLES[m.movementType] ?? 'bg-muted'}`}
        >
          {tMovement(m.movementType)}
        </Badge>
      </TableCell>

      {/* Delta */}
      <TableCell className={`text-right font-mono text-sm font-semibold tabular-nums ${deltaColor}`}>
        {deltaStr}
      </TableCell>

      {/* Stock before → after */}
      <TableCell className="text-right text-xs tabular-nums">
        <span className="text-muted-foreground">{m.quantityBefore}</span>
        <span className="mx-1">→</span>
        <span className="font-medium">{m.quantityAfter}</span>
      </TableCell>

      {/* Notes + inline copy actions for reference/actor UUIDs */}
      <TableCell className="text-xs">
        {m.notes && (
          <p className="mb-1 line-clamp-2 text-foreground/80" title={m.notes}>
            {m.notes}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          {m.referenceId && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => copyToClipboard(m.referenceId!, 'Reference ID')}
                  className="inline-flex items-center gap-1 font-mono hover:text-foreground"
                >
                  <Link2 className="h-3 w-3" />
                  {truncateUuid(m.referenceId)}
                  <Copy className="h-2.5 w-2.5 opacity-40" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {m.referenceType ?? 'Reference'}: {m.referenceId}
                <br />
                <span className="text-xs italic opacity-70">Click để sao chép</span>
              </TooltipContent>
            </Tooltip>
          )}
          {m.performedBy && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => copyToClipboard(m.performedBy!, 'Actor ID')}
                  className="inline-flex items-center gap-1 font-mono hover:text-foreground"
                >
                  <User className="h-3 w-3" />
                  {truncateUuid(m.performedBy)}
                  <Copy className="h-2.5 w-2.5 opacity-40" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                Actor: {m.performedBy}
                <br />
                <span className="text-xs italic opacity-70">Click để sao chép</span>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
