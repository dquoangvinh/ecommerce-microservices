'use client';

import {
  MapPin,
  Phone,
  Star,
  MoreVertical,
  Pencil,
  Trash2,
  Home,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn, badgeClasses } from '@/lib/utils';
import type { UserAddress } from '@/types';

interface AddressCardProps {
  address: UserAddress;
  onEdit?: (address: UserAddress) => void;
  onDelete?: (address: UserAddress) => void;
  isDeleting?: boolean;
}

export function AddressCard({
  address,
  onEdit,
  onDelete,
  isDeleting,
}: AddressCardProps) {
  const TypeIcon = address.type === 'SHIPPING' ? Home : Building2;
  const typeLabel = address.type === 'SHIPPING' ? 'Giao hàng' : 'Thanh toán';

  return (
    <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", address.isDefault ? 'border-primary' : '')}>
      <div className={cn("grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6", "pb-2")}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <TypeIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{typeLabel}</span>
            {address.isDefault && (
              <span className={cn(badgeClasses(), "ml-2")}>
                <Star className="h-3 w-3 mr-1" />
                Mặc định
              </span>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">Tùy chọn</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onEdit && (
                <DropdownMenuItem onClick={() => onEdit(address)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Chỉnh sửa
                </DropdownMenuItem>
              )}
              {onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onDelete(address)}
                    className="text-destructive focus:text-destructive"
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Xóa
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className={cn("px-6", "space-y-2")}>
        <div className="font-medium">{address.recipientName}</div>
        {address.phone && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="h-4 w-4" />
            {address.phone}
          </div>
        )}
        <div className="flex items-start gap-2 text-sm">
          <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
          <div>
            <p>{address.streetAddress}</p>
            <p>
              {address.city}
              {address.state && `, ${address.state}`}
            </p>
            <p>
              {address.postalCode}, {address.country}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
