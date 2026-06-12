'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Eye,
  MoreHorizontal,
  Mail,
  CheckCircle,
  XCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  Ban,
  UserCheck,
} from 'lucide-react';
import type { Column } from '@tanstack/react-table';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { UserStatusBadge } from './user-status-badge';
import type { AdminUser } from '@/types';

// --- Helpers ---

export function getInitials(firstName?: string, lastName?: string, fallback?: string) {
  if (firstName && lastName) return `${firstName[0]}${lastName[0]}`.toUpperCase();
  if (firstName) return firstName.slice(0, 2).toUpperCase();
  if (fallback) return fallback.slice(0, 2).toUpperCase();
  return 'U';
}

export function getUserDisplayName(user: { fullName?: string; firstName?: string; lastName?: string; username?: string; email: string }) {
  if (user.fullName) return user.fullName;
  if (user.firstName && user.lastName) return `${user.firstName} ${user.lastName}`;
  if (user.firstName) return user.firstName;
  return user.username || user.email;
}

export function formatDate(dateString: string | undefined, neverLabel: string) {
  if (!dateString) return neverLabel;
  return new Date(dateString).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateString: string | undefined, neverLabel: string) {
  if (!dateString) return neverLabel;
  return new Date(dateString).toLocaleString('vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRoleBadgeVariant(role: string): 'default' | 'outline' {
  return role === 'ROLE_ADMIN' ? 'default' : 'outline';
}

function formatRoleName(role: string): string {
  return role.replace('ROLE_', '');
}

function SortIcon({ column }: { column: Column<AdminUser, unknown> }) {
  const sorted = column.getIsSorted();
  if (sorted === 'asc') return <ArrowUp className="ml-2 h-4 w-4" aria-hidden="true" />;
  if (sorted === 'desc') return <ArrowDown className="ml-2 h-4 w-4" aria-hidden="true" />;
  return <ArrowUpDown className="ml-2 h-4 w-4 opacity-60" aria-hidden="true" />;
}

function sortAriaLabel(
  column: Column<AdminUser, unknown>,
  headerLabel: string,
  t: (key: string, values?: Record<string, string>) => string
): string {
  const sorted = column.getIsSorted();
  if (sorted === 'asc') return t('aria.sortAsc', { header: headerLabel });
  if (sorted === 'desc') return t('aria.sortDesc', { header: headerLabel });
  return t('aria.sortNone', { header: headerLabel });
}

// --- Actions Cell ---

type TableTranslator = (key: string, values?: Record<string, string>) => string;

interface ActionsCellProps {
  user: AdminUser;
  t: TableTranslator;
  onPreview: (user: AdminUser) => void;
  onToggleStatus?: (user: AdminUser) => void;
}

function ActionsCell({ user, t, onPreview, onToggleStatus }: ActionsCellProps) {
  const isSuspended = user.status === 'SUSPENDED' || user.status === 'DEACTIVATED';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('actions.menu')}>
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onPreview(user)}>
          <Search className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('actions.preview')}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/admin/customers/${user.id}`}>
            <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
            {t('actions.viewDetails')}
          </Link>
        </DropdownMenuItem>
        {onToggleStatus && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onToggleStatus(user)}>
              {isSuspended ? (
                <>
                  <UserCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t('actions.activateUser')}
                </>
              ) : (
                <>
                  <Ban className="mr-2 h-4 w-4 text-destructive" aria-hidden="true" />
                  <span className="text-destructive">{t('actions.suspendUser')}</span>
                </>
              )}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// --- Column Definitions Factory ---

export interface CustomersColumnsOptions {
  t: TableTranslator;
  onPreview: (user: AdminUser) => void;
  onToggleStatus?: (user: AdminUser) => void;
}

export function getCustomersColumns(options: CustomersColumnsOptions): ColumnDef<AdminUser>[] {
  const { t, onPreview, onToggleStatus } = options;

  return [
    // Select
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t('aria.selectAll')}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t('aria.selectRow')}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },

    // User (Avatar + Name + Email)
    {
      accessorKey: 'username',
      meta: { labelKey: 'user' },
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          aria-label={sortAriaLabel(column, t('headers.user'), t)}
        >
          {t('headers.user')}
          <SortIcon column={column} />
        </Button>
      ),
      cell: ({ row }) => {
        const user = row.original;
        return (
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={user.avatarUrl} alt={getUserDisplayName(user)} />
              <AvatarFallback>{getInitials(user.firstName, user.lastName, user.fullName || user.username)}</AvatarFallback>
            </Avatar>
            <div>
              <Link href={`/admin/customers/${user.id}`} className="font-medium text-sm hover:underline">
                {getUserDisplayName(user)}
              </Link>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Mail className="h-3 w-3" aria-hidden="true" />
                {user.email}
              </div>
            </div>
          </div>
        );
      },
    },

    // Roles
    {
      accessorKey: 'roles',
      meta: { labelKey: 'roles' },
      header: t('headers.roles'),
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.roles.map((role) => (
            <Badge key={role} variant={getRoleBadgeVariant(role)} className="text-xs">
              {formatRoleName(role)}
            </Badge>
          ))}
        </div>
      ),
      enableSorting: false,
    },

    // Status
    {
      accessorKey: 'status',
      meta: { labelKey: 'status' },
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          aria-label={sortAriaLabel(column, t('headers.status'), t)}
        >
          {t('headers.status')}
          <SortIcon column={column} />
        </Button>
      ),
      cell: ({ row }) => <UserStatusBadge status={row.getValue('status')} />,
    },

    // Verified
    {
      accessorKey: 'emailVerified',
      meta: { labelKey: 'verified' },
      header: t('headers.verified'),
      cell: ({ row }) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex justify-center">
              {row.getValue('emailVerified') ? (
                <CheckCircle className="h-5 w-5 text-green-600" aria-hidden="true" />
              ) : (
                <XCircle className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent>
            {row.getValue('emailVerified') ? t('emailVerified') : t('emailNotVerified')}
          </TooltipContent>
        </Tooltip>
      ),
      enableSorting: false,
      size: 60,
    },

    // Last Login
    {
      accessorKey: 'lastLoginAt',
      meta: { labelKey: 'lastLogin' },
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          aria-label={sortAriaLabel(column, t('headers.lastLogin'), t)}
        >
          {t('headers.lastLogin')}
          <SortIcon column={column} />
        </Button>
      ),
      cell: ({ row }) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="text-sm text-muted-foreground">
              {formatDate(row.getValue('lastLoginAt'), t('never'))}
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {formatDateTime(row.getValue('lastLoginAt'), t('never'))}
          </TooltipContent>
        </Tooltip>
      ),
    },

    // Actions
    {
      id: 'actions',
      header: t('headers.actions'),
      cell: ({ row }) => (
        <ActionsCell
          user={row.original}
          t={t}
          onPreview={onPreview}
          onToggleStatus={onToggleStatus}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 60,
    },
  ];
}
