'use client';

import { useTranslations } from 'next-intl';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AdminUserFilters, UserStatus } from '@/types';

interface UserFiltersProps {
  filters: AdminUserFilters;
  onFiltersChange: (filters: AdminUserFilters) => void;
}

const STATUS_VALUES: UserStatus[] = ['ACTIVE', 'PENDING', 'SUSPENDED', 'DEACTIVATED'];

type EmailVerifiedFilter = 'all' | 'verified' | 'unverified';
type StatusFilter = 'all' | UserStatus;

function emailVerifiedValue(v?: boolean): EmailVerifiedFilter {
  if (v === true) return 'verified';
  if (v === false) return 'unverified';
  return 'all';
}

export function UserFilters({ filters, onFiltersChange }: UserFiltersProps) {
  const t = useTranslations('admin.customers.filters');
  const tStatus = useTranslations('admin.customers.status');

  const hasActiveFilter =
    !!filters.keyword ||
    !!filters.status ||
    filters.emailVerified !== undefined ||
    !!filters.startDate ||
    !!filters.endDate;

  const patch = (next: Partial<AdminUserFilters>) =>
    onFiltersChange({ ...filters, ...next });

  const statusValue: StatusFilter = filters.status ?? 'all';

  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
      {/* Keyword search */}
      <div className="relative w-full md:max-w-sm">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          placeholder={t('searchPlaceholder')}
          className="pl-9"
          name="customer-search"
          autoComplete="off"
          value={filters.keyword ?? ''}
          onChange={(e) => patch({ keyword: e.target.value || undefined })}
        />
      </div>

      {/* Status */}
      <div className="min-w-[180px]">
        <label className="mb-1 block text-xs text-muted-foreground">
          {t('statusLabel')}
        </label>
        <Select
          value={statusValue}
          onValueChange={(v) =>
            patch({ status: v === 'all' ? undefined : (v as UserStatus) })
          }
        >
          <SelectTrigger>
            <SelectValue placeholder={t('allStatuses')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatuses')}</SelectItem>
            {STATUS_VALUES.map((s) => (
              <SelectItem key={s} value={s}>
                {tStatus(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Email verified */}
      <div className="min-w-[180px]">
        <label className="mb-1 block text-xs text-muted-foreground">
          {t('emailVerifiedLabel')}
        </label>
        <Select
          value={emailVerifiedValue(filters.emailVerified)}
          onValueChange={(v) =>
            patch({
              emailVerified:
                v === 'all' ? undefined : v === 'verified' ? true : false,
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('all')}</SelectItem>
            <SelectItem value="verified">{t('verified')}</SelectItem>
            <SelectItem value="unverified">{t('notVerified')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Start date */}
      <div>
        <label className="mb-1 block text-xs text-muted-foreground">
          {t('createdAfter')}
        </label>
        <Input
          type="date"
          value={filters.startDate ?? ''}
          onChange={(e) => patch({ startDate: e.target.value || undefined })}
          className="w-[160px]"
        />
      </div>

      {/* End date */}
      <div>
        <label className="mb-1 block text-xs text-muted-foreground">
          {t('createdBefore')}
        </label>
        <Input
          type="date"
          value={filters.endDate ?? ''}
          onChange={(e) => patch({ endDate: e.target.value || undefined })}
          className="w-[160px]"
        />
      </div>

      {/* Clear */}
      {hasActiveFilter && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => onFiltersChange({})}
          className="self-end"
        >
          <X className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('clear')}
        </Button>
      )}
    </div>
  );
}
