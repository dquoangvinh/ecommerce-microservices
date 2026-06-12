'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Mail,
  Phone,
  Calendar,
  Clock,
  Shield,
  CheckCircle,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { UserStatusBadge } from './user-status-badge';
import { getInitials, formatDate, formatDateTime } from './customers-columns';
import type { AdminUser } from '@/types';

interface CustomerQuickPreviewSheetProps {
  user: AdminUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CustomerQuickPreviewSheet({ user, open, onOpenChange }: CustomerQuickPreviewSheetProps) {
  const t = useTranslations('admin.customers.preview');

  if (!user) return null;

  const displayName = user.fullName || (user.firstName && user.lastName
    ? `${user.firstName} ${user.lastName}`
    : user.username || user.email);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto overscroll-contain">
        <SheetHeader>
          <SheetTitle className="text-balance">{t('title')}</SheetTitle>
          <SheetDescription>{t('subtitle')}</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Avatar + Name + Status */}
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={user.avatarUrl} alt={displayName} />
              <AvatarFallback className="text-lg">
                {getInitials(user.firstName, user.lastName, user.fullName || user.username)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-lg font-semibold">{displayName}</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
              <div className="mt-1">
                <UserStatusBadge status={user.status} />
              </div>
            </div>
          </div>

          <hr className="border-border" />

          {/* Contact Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span className="text-sm">{user.email}</span>
              {user.emailVerified ? (
                <CheckCircle className="h-4 w-4 text-green-600 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              )}
            </div>
            {user.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
                <span className="text-sm">{user.phone}</span>
              </div>
            )}
          </div>

          <hr className="border-border" />

          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground flex items-center gap-1">
                <Shield className="h-3 w-3" aria-hidden="true" /> {t('roles')}
              </p>
              <div className="flex flex-wrap gap-1 mt-1">
                {user.roles.map((role) => (
                  <Badge key={role} variant="outline" className="text-xs">
                    {role.replace('ROLE_', '')}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" aria-hidden="true" /> {t('memberSince')}
              </p>
              <p className="font-medium mt-1">
                {formatDate(user.createdAt, t('never'))}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden="true" /> {t('lastLogin')}
              </p>
              <p className="font-medium mt-1">
                {formatDateTime(user.lastLoginAt, t('never'))}
              </p>
            </div>
          </div>

          <hr className="border-border" />

          {/* Footer: View Full Details */}
          <Button asChild className="w-full">
            <Link href={`/admin/customers/${user.id}`}>
              {t('viewFullDetails')}
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
