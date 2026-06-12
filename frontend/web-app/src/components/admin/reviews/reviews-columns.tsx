'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import {
  Star,
  Check,
  X,
  Trash2,
  BadgeCheck,
  MoreHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { AdminReview } from '@/lib/api/admin-reviews';

// --- Helpers ---

function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${i <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/30'}`}
        />
      ))}
    </div>
  );
}

type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

function StatusBadge({ status, t }: { status: ReviewStatus; t: (key: string) => string }) {
  const map: Record<ReviewStatus, { variant: 'default' | 'outline' | 'destructive'; label: string }> = {
    PENDING: { variant: 'outline', label: t('status.pending') },
    APPROVED: { variant: 'default', label: t('status.approved') },
    REJECTED: { variant: 'destructive', label: t('status.rejected') },
  };
  const { variant, label } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
}

// --- Actions Cell ---

interface ActionsCellProps {
  review: AdminReview;
  t: (key: string) => string;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
}

function ActionsCell({ review, t, onApprove, onReject, onDelete }: ActionsCellProps) {
  return (
    <div className="flex items-center justify-center gap-1">
      {review.status === 'PENDING' && (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                onClick={() => onApprove(review.id)}
              >
                <Check className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('actions.approve')}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => onReject(review.id)}
              >
                <X className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('actions.reject')}</TooltipContent>
          </Tooltip>
        </>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {review.status !== 'APPROVED' && (
            <DropdownMenuItem onClick={() => onApprove(review.id)}>
              <Check className="mr-2 h-4 w-4" />
              {t('actions.approve')}
            </DropdownMenuItem>
          )}
          {review.status !== 'REJECTED' && (
            <DropdownMenuItem onClick={() => onReject(review.id)}>
              <X className="mr-2 h-4 w-4" />
              {t('actions.reject')}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => onDelete(review.id)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {t('actions.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// --- Column Definitions Factory ---

export interface ReviewsColumnsOptions {
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  t: (key: string) => string;
}

export function getReviewsColumns(options: ReviewsColumnsOptions): ColumnDef<AdminReview>[] {
  const { onApprove, onReject, onDelete, t } = options;

  return [
    // Select
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },

    // Product Name
    {
      accessorKey: 'productName',
      header: t('table.product'),
      cell: ({ row }) => (
        <span className="font-medium max-w-[150px] truncate block">
          {row.getValue('productName')}
        </span>
      ),
    },

    // User Name
    {
      accessorKey: 'userName',
      header: t('table.customer'),
      cell: ({ row }) => row.getValue('userName'),
    },

    // Rating
    {
      accessorKey: 'rating',
      header: t('table.rating'),
      cell: ({ row }) => <RatingStars rating={row.getValue('rating')} />,
    },

    // Content (title + comment)
    {
      id: 'content',
      header: t('table.content'),
      cell: ({ row }) => {
        const review = row.original;
        return (
          <div className="max-w-[250px]">
            {review.title && (
              <p className="font-medium text-sm truncate">{review.title}</p>
            )}
            <p className="text-sm text-muted-foreground line-clamp-2">
              {review.comment}
            </p>
          </div>
        );
      },
      enableSorting: false,
    },

    // Verified Purchase
    {
      accessorKey: 'verifiedPurchase',
      header: t('table.verified'),
      cell: ({ row }) =>
        row.getValue('verifiedPurchase') ? (
          <Tooltip>
            <TooltipTrigger>
              <BadgeCheck className="h-4 w-4 text-green-600" />
            </TooltipTrigger>
            <TooltipContent>{t('table.verifiedPurchase')}</TooltipContent>
          </Tooltip>
        ) : null,
      enableSorting: false,
      size: 60,
    },

    // Status
    {
      accessorKey: 'status',
      header: t('table.status'),
      cell: ({ row }) => (
        <StatusBadge status={row.getValue('status')} t={t} />
      ),
    },

    // Created At
    {
      accessorKey: 'createdAt',
      header: t('table.date'),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground whitespace-nowrap">
          {format(new Date(row.getValue('createdAt')), 'dd/MM/yyyy')}
        </span>
      ),
    },

    // Actions
    {
      id: 'actions',
      header: () => <span className="text-center block">{t('table.actions')}</span>,
      cell: ({ row }) => (
        <ActionsCell
          review={row.original}
          t={t}
          onApprove={onApprove}
          onReject={onReject}
          onDelete={onDelete}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 120,
    },
  ];
}
