'use client';

import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type RowSelectionState,
} from '@tanstack/react-table';
import { Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// --- Skeleton ---

function TableBodySkeleton({ columnCount, rowCount = 5 }: { columnCount: number; rowCount?: number }) {
  return (
    <>
      {Array.from({ length: rowCount }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: columnCount }).map((_, j) => (
            <TableCell key={j}>
              <Skeleton className="h-4 w-full max-w-[120px]" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

// --- Props ---

export interface AdminDataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  isLoading?: boolean;

  // Server-side pagination
  pageIndex: number;
  pageSize?: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;

  // Server-side sorting (opt-in)
  manualSorting?: boolean;
  onSortingChange?: (sorting: SortingState) => void;

  // Row selection (optional)
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: React.Dispatch<React.SetStateAction<RowSelectionState>>;
  enableRowSelection?: boolean;

  // Toolbar slot
  toolbar?: React.ReactNode;

  // Empty state
  emptyIcon?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;

  // i18n
  t: {
    showing?: string;
    empty?: string;
    columns?: string;
    selectedCount?: string;
    rowsPerPage?: string;
    pageOf?: string;
  };

  // Custom class
  className?: string;
}

// --- Component ---

export function AdminDataTable<TData, TValue>({
  columns,
  data,
  isLoading,
  pageIndex,
  pageSize = 10,
  totalPages,
  totalElements,
  onPageChange,
  onPageSizeChange,
  manualSorting = false,
  onSortingChange: onSortingChangeProp,
  rowSelection = {},
  onRowSelectionChange,
  enableRowSelection = false,
  toolbar,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  t,
  className,
}: AdminDataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});

  const handleSortingChange = React.useCallback(
    (updaterOrValue: SortingState | ((old: SortingState) => SortingState)) => {
      setSorting((old) => {
        const newSorting = typeof updaterOrValue === 'function' ? updaterOrValue(old) : updaterOrValue;
        onSortingChangeProp?.(newSorting);
        return newSorting;
      });
    },
    [onSortingChangeProp]
  );

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
    },
    onSortingChange: handleSortingChange,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: onRowSelectionChange as React.Dispatch<React.SetStateAction<RowSelectionState>>,
    getCoreRowModel: getCoreRowModel(),
    ...(manualSorting
      ? { manualSorting: true }
      : { getSortedRowModel: getSortedRowModel() }),
    manualPagination: true,
    pageCount: totalPages,
    enableRowSelection,
  });

  const selectedCount = table.getFilteredSelectedRowModel().rows.length;

  return (
    <TooltipProvider>
      <div className={className}>
        {/* Toolbar + Column Visibility */}
        <div className="flex flex-col gap-4 mb-4">
          {toolbar}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {totalElements > 0
                ? (t.showing ?? `Hiển thị ${data.length} / ${totalElements}`)
                    .replace('{count}', String(data.length))
                    .replace('{total}', String(totalElements))
                : (t.empty ?? 'Không có dữ liệu')}
            </p>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Settings2 className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t.columns ?? 'Cột'}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      style={header.column.columnDef.size ? { width: `${header.column.columnDef.size}px` } : undefined}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableBodySkeleton columnCount={columns.length} />
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="text-center py-12">
                    <div className="flex flex-col items-center gap-2">
                      {emptyIcon}
                      {emptyTitle && <p className="font-medium">{emptyTitle}</p>}
                      <p className="text-sm text-muted-foreground">
                        {emptyDescription ?? t.empty ?? 'Không có dữ liệu'}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Footer: Selection + Pagination */}
        <div className="flex items-center justify-between border-t px-4 py-3 mt-0">
          {/* Selection info */}
          <div className="text-muted-foreground hidden flex-1 text-sm lg:flex">
            {enableRowSelection && selectedCount > 0
              ? (t.selectedCount ?? `${selectedCount} / ${totalElements} đã chọn`)
                  .replace('{count}', String(selectedCount))
                  .replace('{total}', String(totalElements))
              : `${totalElements} bản ghi`}
          </div>

          {totalPages > 0 && (
            <div className="flex w-full items-center gap-8 lg:w-fit">
              {/* Rows per page */}
              {onPageSizeChange && (
                <div className="hidden items-center gap-2 lg:flex">
                  <span className="text-sm font-medium">{t.rowsPerPage ?? 'Số dòng'}</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => onPageSizeChange(Number(value))}
                  >
                    <SelectTrigger className="h-8 w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent side="top">
                      {[10, 20, 50].map((size) => (
                        <SelectItem key={size} value={String(size)}>{size}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Page indicator */}
              <div className="flex w-fit items-center justify-center text-sm font-medium">
                {(t.pageOf ?? 'Trang {current} / {total}')
                  .replace('{current}', String(totalPages === 0 ? 0 : pageIndex + 1))
                  .replace('{total}', String(totalPages))}
              </div>

              {/* Pagination buttons */}
              <div className="ml-auto flex items-center gap-2 lg:ml-0">
                <Button
                  variant="outline"
                  size="icon"
                  className="hidden h-8 w-8 lg:flex"
                  onClick={() => onPageChange(0)}
                  disabled={pageIndex === 0}
                >
                  <ChevronsLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => onPageChange(Math.max(0, pageIndex - 1))}
                  disabled={pageIndex === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => onPageChange(Math.min(totalPages - 1, pageIndex + 1))}
                  disabled={pageIndex >= totalPages - 1}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="hidden h-8 w-8 lg:flex"
                  onClick={() => onPageChange(totalPages - 1)}
                  disabled={pageIndex >= totalPages - 1}
                >
                  <ChevronsRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
