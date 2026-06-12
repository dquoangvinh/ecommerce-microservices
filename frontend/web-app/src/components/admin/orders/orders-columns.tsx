'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import {
  Eye,
  MoreHorizontal,
  ArrowUpDown,
  Clock,
  CheckCircle,
  XCircle,
  Package,
  Truck,
  DollarSign,
  Search,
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
import type { Order, OrderStatus } from '@/types';
import { nextStatus, canCancel, forwardActionKey } from '@/lib/orders/transitions';

// Icon for the button that advances an order to the given next status.
const forwardIcon: Partial<Record<OrderStatus, React.ElementType>> = {
  PROCESSING: Package,
  SHIPPED: Truck,
  DELIVERED: CheckCircle,
  COMPLETED: CheckCircle,
};

// --- Status config (mirrored from page.tsx) ---

const statusIconMap: Record<string, React.ElementType> = {
  PENDING: Clock,
  PAID: CheckCircle,
  PROCESSING: Package,
  SHIPPED: Truck,
  DELIVERED: CheckCircle,
  COMPLETED: CheckCircle,
  CANCELLED: XCircle,
  REFUNDED: DollarSign,
};

const statusBadgeClass: Record<string, string> = {
  PENDING: 'border-yellow-200 bg-yellow-100 text-yellow-800',
  PAID: 'border-blue-200 bg-blue-100 text-blue-800',
  PROCESSING: 'border-indigo-200 bg-indigo-100 text-indigo-800',
  SHIPPED: 'border-purple-200 bg-purple-100 text-purple-800',
  DELIVERED: 'border-green-200 bg-green-100 text-green-800',
  COMPLETED: 'border-emerald-200 bg-emerald-100 text-emerald-800',
  CANCELLED: '',
  REFUNDED: '',
};

function getStatusBadgeVariant(status: string): 'outline' | 'destructive' | 'secondary' {
  if (status === 'CANCELLED') return 'destructive';
  if (status === 'REFUNDED') return 'secondary';
  return 'outline';
}

function getPaymentBadgeVariant(paymentStatus: string): 'default' | 'outline' | 'destructive' | 'secondary' {
  if (paymentStatus === 'PAID' || paymentStatus === 'COMPLETED') return 'default';
  if (paymentStatus === 'FAILED') return 'destructive';
  if (paymentStatus === 'REFUNDED') return 'secondary';
  return 'outline';
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

// --- Actions Cell ---

interface ActionsCellProps {
  order: Order;
  t: (key: string, values?: Record<string, unknown>) => string;
  onPreview: (order: Order) => void;
  onStatusChange: (orderId: string, newStatus: OrderStatus) => void;
  onCancel: (orderId: string) => void;
}

function ActionsCell({ order, t, onPreview, onStatusChange, onCancel }: ActionsCellProps) {
  const status = order.status as OrderStatus;
  const next = nextStatus(status);
  const fwdKey = forwardActionKey(status);
  const FwdIcon = next ? forwardIcon[next] ?? CheckCircle : CheckCircle;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('tooltip.actions')}>
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">{t('tooltip.actions')}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onPreview(order)}>
          <Eye className="mr-2 h-4 w-4" />
          {t('actions.quickView')}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/admin/orders/${order.orderNumber}`}>
            <Eye className="mr-2 h-4 w-4" />
            {t('actions.viewDetails')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* Forward action: derived from the backend-mirrored transition map
            (single valid next status). No-op states show no forward action. */}
        {next && fwdKey && (
          <DropdownMenuItem onClick={() => onStatusChange(order.id, next)}>
            <FwdIcon className="mr-2 h-4 w-4" />
            {t(fwdKey)}
          </DropdownMenuItem>
        )}
        {/* Cancel: only when backend allows it, and via the dedicated cancel
            endpoint (saga compensation) — NOT updateStatus('CANCELLED'). */}
        {canCancel(status) && (
          <>
            {next && fwdKey && <DropdownMenuSeparator />}
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => onCancel(order.id)}
            >
              <XCircle className="mr-2 h-4 w-4" />
              {t('actions.cancelOrder')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// --- Column Definitions Factory ---

export interface OrdersColumnsOptions {
  t: (key: string, values?: Record<string, unknown>) => string;
  tHas: (key: string) => boolean;
  onPreview: (order: Order) => void;
  onStatusChange: (orderId: string, newStatus: OrderStatus) => void;
  onCancel: (orderId: string) => void;
}

export function getOrdersColumns(options: OrdersColumnsOptions): ColumnDef<Order>[] {
  const { t, tHas, onPreview, onStatusChange, onCancel } = options;

  return [
    // Select
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t('selection.selectAll')}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t('selection.selectRow', { order: row.original.orderNumber })}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },

    // Order Number
    {
      accessorKey: 'orderNumber',
      header: t('table.order'),
      cell: ({ row }) => (
        <Link
          href={`/admin/orders/${row.original.orderNumber}`}
          className="font-medium hover:underline"
        >
          {row.original.orderNumber}
        </Link>
      ),
      enableSorting: false,
    },

    // Customer
    {
      id: 'customer',
      header: t('table.customer'),
      cell: ({ row }) => (
        <div className="font-medium">{row.original.shippingAddress?.fullName}</div>
      ),
      enableSorting: false,
    },

    // Items count
    {
      id: 'items',
      header: t('table.items'),
      cell: ({ row }) => (
        <Badge variant="secondary">
          {t('itemCount', { count: row.original.items.reduce((sum, item) => sum + item.quantity, 0) })}
        </Badge>
      ),
      enableSorting: false,
    },

    // Total Amount (sortable)
    {
      accessorKey: 'total',
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          {t('table.total')}
          <ArrowUpDown className="ml-1 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="text-right font-medium tabular-nums">
          {formatCurrency(row.original.total)}
        </div>
      ),
    },

    // Payment Status
    {
      accessorKey: 'paymentStatus',
      header: () => <div className="text-center">{t('table.payment')}</div>,
      cell: ({ row }) => {
        const ps = row.original.paymentStatus;
        return (
          <div className="text-center">
            <Badge variant={getPaymentBadgeVariant(ps)}>
              {tHas(`paymentStatus.${ps}`) ? t(`paymentStatus.${ps}`) : ps}
            </Badge>
          </div>
        );
      },
      enableSorting: false,
    },

    // Order Status
    {
      accessorKey: 'status',
      header: () => <div className="text-center">{t('table.status')}</div>,
      cell: ({ row }) => {
        const status = row.original.status;
        const statusKey = status.toLowerCase();
        const StatusIcon = statusIconMap[status] || Clock;

        return (
          <div className="text-center">
            <Badge
              variant={getStatusBadgeVariant(status)}
              className={statusBadgeClass[status] || ''}
            >
              <StatusIcon className="h-3 w-3" />
              {tHas(`status.${statusKey}`) ? t(`status.${statusKey}`) : statusKey}
            </Badge>
          </div>
        );
      },
      enableSorting: false,
    },

    // Created At
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          {t('table.date')}
          <ArrowUpDown className="ml-1 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {format(new Date(row.original.createdAt), 'dd MMM yyyy, HH:mm')}
        </span>
      ),
    },

    // Actions
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <ActionsCell
          order={row.original}
          t={t}
          onPreview={onPreview}
          onStatusChange={onStatusChange}
          onCancel={onCancel}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 48,
    },
  ];
}
