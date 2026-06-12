'use client';

import { useTranslations } from 'next-intl';
import { MapPin, Phone, Star, Home, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import type { UserAddress } from '@/types';

interface UserAddressListProps {
  addresses: UserAddress[];
  isLoading?: boolean;
}

function AddressCardReadonly({ address }: { address: UserAddress }) {
  const t = useTranslations('admin.customers.addressList');
  const TypeIcon = address.type === 'SHIPPING' ? Home : Building2;
  const typeLabel = address.type === 'SHIPPING' ? t('typeShipping') : t('typeBilling');

  return (
    <div
      className={cn(
        'bg-card text-card-foreground flex flex-col gap-4 rounded-xl border p-6 shadow-sm',
        address.isDefault && 'border-primary'
      )}
    >
      <div className="flex items-center gap-2">
        <TypeIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm text-muted-foreground">{typeLabel}</span>
        {address.isDefault && (
          <Badge variant="secondary" className="ml-auto">
            <Star className="h-3 w-3 mr-1" aria-hidden="true" />
            {t('default')}
          </Badge>
        )}
      </div>

      <div className="space-y-2">
        <div className="font-medium">{address.recipientName}</div>
        {address.phone && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="h-4 w-4" aria-hidden="true" />
            {address.phone}
          </div>
        )}
        <div className="flex items-start gap-2 text-sm">
          <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" aria-hidden="true" />
          <div>
            <p>{address.streetAddress}</p>
            {address.ward && <p>{address.ward}</p>}
            <p>
              {address.city}
              {address.state && `, ${address.state}`}
            </p>
            {(address.postalCode || address.country) && (
              <p>
                {address.postalCode && `${address.postalCode}, `}
                {address.country}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AddressListSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[1, 2].map((i) => (
        <div key={i} className="bg-card rounded-xl border p-6 space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-12 w-full" />
        </div>
      ))}
    </div>
  );
}

export function UserAddressList({ addresses, isLoading }: UserAddressListProps) {
  const t = useTranslations('admin.customers.addressList');

  if (isLoading) {
    return <AddressListSkeleton />;
  }

  if (addresses.length === 0) {
    return (
      <div className="bg-card text-card-foreground flex flex-col items-center rounded-xl border py-12 shadow-sm">
        <MapPin className="h-12 w-12 text-muted-foreground/50 mb-4" aria-hidden="true" />
        <p className="text-lg font-medium">{t('emptyTitle')}</p>
        <p className="text-sm text-muted-foreground mt-1">
          {t('emptyDesc')}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {addresses.map((address) => (
        <AddressCardReadonly key={address.id} address={address} />
      ))}
    </div>
  );
}
