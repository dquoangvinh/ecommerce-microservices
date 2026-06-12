'use client';

import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowUpDown,
  Eye,
  ExternalLink,
  MoreHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { PaymentStatusBadge } from './payment-status-badge';
import { PaymentMethodBadge } from './payment-method-badge';
import type { Payment } from '@/types';

// --- Helpers ---

const formatCurrency = (amount: number, currency = 'VND') =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency }).format(amount);

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

// --- Actions Cell ---

interface ActionsCellProps {
  payment: Payment;
  t: (key: string) => string;
  onViewDetail: (payment: Payment) => void;
}

function ActionsCell({ payment, t, onViewDetail }: ActionsCellProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">{t('tooltip.actions')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('tooltip.actions')}</TooltipContent>
        </Tooltip>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onViewDetail(payment)}>
          <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('actions.viewDetail')}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`/admin/orders/${payment.orderId}`}>
            <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />
            {t('actions.viewOrder')}
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// --- Column Definitions Factory ---

export interface PaymentsColumnsOptions {
  onViewDetail: (payment: Payment) => void;
  t: (key: string) => string;
}

export function getPaymentsColumns(options: PaymentsColumnsOptions): ColumnDef<Payment>[] {
  const { onViewDetail, t } = options;

  return [
    // Payment ID
    {
      accessorKey: 'id',
      header: t('table.paymentId'),
      cell: ({ row }) => (
        <span className="font-mono text-xs">
          {row.original.id.slice(0, 8)}&hellip;
        </span>
      ),
      enableSorting: false,
    },

    // Created At (sortable)
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          {t('table.date')}
          <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },

    // Amount (sortable, right-aligned)
    {
      accessorKey: 'amount',
      header: ({ column }) => (
        <div className="text-right">
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            {t('table.amount')}
            <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right font-medium tabular-nums">
          {formatCurrency(row.original.amount, row.original.currency)}
        </div>
      ),
    },

    // Method
    {
      accessorKey: 'method',
      header: t('table.method'),
      cell: ({ row }) => <PaymentMethodBadge method={row.original.method} />,
      enableSorting: false,
    },

    // Status
    {
      accessorKey: 'status',
      header: t('table.status'),
      cell: ({ row }) => (
        <div className="text-center">
          <PaymentStatusBadge status={row.original.status} />
        </div>
      ),
      enableSorting: false,
    },

    // Transaction ID
    {
      accessorKey: 'transactionId',
      header: t('table.transactionId'),
      cell: ({ row }) => (
        <span className="font-mono text-xs">
          {row.original.transactionId || '-'}
        </span>
      ),
      enableSorting: false,
    },

    // Actions
    {
      id: 'actions',
      cell: ({ row }) => (
        <ActionsCell
          payment={row.original}
          t={t}
          onViewDetail={onViewDetail}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 48,
    },
  ];
}
