'use client';

import { useState } from 'react';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  ArrowLeft,
  Smartphone,
  Pencil,
  KeyRound,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn, badgeClasses } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTranslations } from 'next-intl';
import { UserStatusBadge } from './user-status-badge';
import { EditUserModal } from './edit-user-modal';
import { UserAddressList } from './user-address-list';
import { UserOrderHistory } from './user-order-history';
import { ResetPasswordModal } from './reset-password-modal';
import { formatDate, formatDateTime } from './customers-columns';
import type {
  AdminUser,
  UserAddress,
  UpdateUserRequest,
  UserOrderSummary,
} from '@/types';

interface UserDetailProps {
  user: AdminUser | null;
  isLoading?: boolean;
  addresses?: UserAddress[];
  addressesLoading?: boolean;
  orders?: UserOrderSummary[];
  ordersLoading?: boolean;
  totalOrders?: number;
  hasMoreOrders?: boolean;
  onLoadMoreOrders?: () => void;
  onEditUser?: (userId: string, data: UpdateUserRequest) => Promise<void>;
  onResetPassword?: (email: string) => Promise<void>;
}

function getInitials(firstName?: string, lastName?: string, fallback?: string) {
  if (firstName && lastName) {
    return `${firstName[0]}${lastName[0]}`.toUpperCase();
  }
  if (firstName) {
    return firstName.slice(0, 2).toUpperCase();
  }
  if (fallback) {
    return fallback.slice(0, 2).toUpperCase();
  }
  return 'U';
}

function formatRoleName(role: string): string {
  return role.replace('ROLE_', '');
}

function UserDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-20 w-20 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

export function UserDetail({
  user,
  isLoading,
  addresses = [],
  addressesLoading,
  orders = [],
  ordersLoading,
  totalOrders,
  hasMoreOrders,
  onLoadMoreOrders,
  onEditUser,
  onResetPassword,
}: UserDetailProps) {
  const t = useTranslations('admin.customers');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [resetPasswordModalOpen, setResetPasswordModalOpen] = useState(false);

  if (isLoading) {
    return <UserDetailSkeleton />;
  }

  if (!user) {
    return (
      <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
        <div className={cn("px-6", "py-12")}>
          <div className="text-center">
            <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" aria-hidden="true" />
            <p className="text-lg font-medium">{t('detail.notFoundTitle')}</p>
            <p className="text-sm text-muted-foreground mb-4">
              {t('detail.notFoundDesc')}
            </p>
            <Button asChild>
              <Link href="/admin/customers">
                <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('detail.backToList')}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="flex items-start gap-4">
          <Avatar className="h-20 w-20">
            <AvatarImage src={user.avatarUrl} alt={user.fullName || user.email} />
            <AvatarFallback className="text-2xl">
              {getInitials(user.firstName, user.lastName, user.fullName || user.username)}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold text-balance">
              {user.fullName || (user.firstName && user.lastName
                ? `${user.firstName} ${user.lastName}`
                : user.username || user.email)}
            </h1>
            <p className="text-muted-foreground">{user.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <UserStatusBadge status={user.status} />
              {user.roles.map((role) => (
                <span key={role} className={badgeClasses("outline")}>
                  {formatRoleName(role)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {onEditUser && (
            <Button variant="outline" onClick={() => setEditModalOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
              {t('detail.edit')}
            </Button>
          )}
          {onResetPassword && (
            <Button
              variant="outline"
              onClick={() => setResetPasswordModalOpen(true)}
            >
              <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" />
              {t('detail.resetPassword')}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">{t('detail.tabs.overview')}</TabsTrigger>
          <TabsTrigger value="orders">{t('detail.tabs.orders')}</TabsTrigger>
          <TabsTrigger value="addresses">{t('detail.tabs.addresses')}</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Thông tin liên hệ */}
            <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
              <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
                <div className={cn("leading-none font-semibold", "text-lg")}>{t('detail.contactInfo')}</div>
              </div>
              <div className={cn("px-6", "space-y-4")}>
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium">{user.email}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      {user.emailVerified ? (
                        <>
                          <CheckCircle className="h-3 w-3 text-green-600" aria-hidden="true" />
                          {t('detail.verified')}
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3 text-destructive" aria-hidden="true" />
                          {t('detail.notVerified')}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {user.phone && (
                  <div className="flex items-center gap-3">
                    <Phone className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    <p className="text-sm">{user.phone}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Chi tiết tài khoản */}
            <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
              <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
                <div className={cn("leading-none font-semibold", "text-lg")}>{t('detail.accountDetails')}</div>
              </div>
              <div className={cn("px-6", "space-y-4")}>
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium">{t('detail.memberSince')}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(user.createdAt, t('table.never'))}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium">{t('detail.lastLogin')}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDateTime(user.lastLoginAt, t('table.never'))}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Smartphone className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium">{t('detail.twoFactorAuth')}</p>
                    <p className="text-sm text-muted-foreground">
                      {t('detail.notAvailable')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
              <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "pb-2")}>
                <div className={cn("leading-none font-semibold", "text-sm font-medium text-muted-foreground")}>
                  {t('detail.accountStatus')}
                </div>
              </div>
              <div className="px-6">
                <UserStatusBadge status={user.status} />
              </div>
            </div>
            <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
              <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "pb-2")}>
                <div className={cn("leading-none font-semibold", "text-sm font-medium text-muted-foreground")}>
                  {t('detail.roles')}
                </div>
              </div>
              <div className="px-6 flex gap-2">
                {user.roles.map((role) => (
                  <span key={role} className={badgeClasses("outline")}>
                    {formatRoleName(role)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Orders Tab */}
        <TabsContent value="orders">
          <UserOrderHistory
            orders={orders}
            isLoading={ordersLoading}
            totalCount={totalOrders}
            hasMore={hasMoreOrders}
            onLoadMore={onLoadMoreOrders}
          />
        </TabsContent>

        {/* Addresses Tab */}
        <TabsContent value="addresses">
          <UserAddressList
            addresses={addresses}
            isLoading={addressesLoading}
          />
        </TabsContent>
      </Tabs>

      {/* Edit User Modal */}
      {onEditUser && (
        <EditUserModal
          user={user}
          open={editModalOpen}
          onOpenChange={setEditModalOpen}
          onSave={onEditUser}
        />
      )}

      {/* Reset Password Modal */}
      {onResetPassword && (
        <ResetPasswordModal
          user={user}
          open={resetPasswordModalOpen}
          onOpenChange={setResetPasswordModalOpen}
          onConfirm={onResetPassword}
        />
      )}
    </div>
  );
}
