'use client';

import { useState } from 'react';
import { Plus, MapPin, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

import { Skeleton } from '@/components/ui/skeleton';
import { AddressForm } from './address-form';
import { useAddresses, useCreateAddress } from '@/hooks/use-addresses';
import type { UserAddress, CreateAddressRequest } from '@/types';
import { toast } from 'sonner';
import { cn, badgeClasses } from '@/lib/utils';

interface AddressSelectorProps {
  selectedAddressId?: string;
  onSelect: (address: UserAddress) => void;
  addressType?: 'SHIPPING' | 'BILLING';
}

export function AddressSelector({
  selectedAddressId,
  onSelect,
  addressType,
}: AddressSelectorProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const { data: addresses, isLoading } = useAddresses();
  const createMutation = useCreateAddress();

  // Filter by type if specified
  const filteredAddresses = addressType
    ? addresses?.filter((a) => a.type === addressType)
    : addresses;

  // Sort: default first, then by id
  const sortedAddresses = filteredAddresses?.sort((a, b) => {
    if (a.isDefault && !b.isDefault) return -1;
    if (!a.isDefault && b.isDefault) return 1;
    return 0;
  });

  const handleCreateAddress = async (data: CreateAddressRequest) => {
    try {
      const newAddress = await createMutation.mutateAsync({
        ...data,
        type: addressType || data.type,
      });
      toast.success('Đã thêm địa chỉ mới');
      setShowAddForm(false);
      onSelect(newAddress);
    } catch (error) {
      toast.error('Không thể thêm địa chỉ');
      throw error;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!sortedAddresses || sortedAddresses.length === 0) {
    return (
      <div className="text-center py-8">
        <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground mb-4">Chưa có địa chỉ nào</p>
        <Button onClick={() => setShowAddForm(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Thêm địa chỉ mới
        </Button>
        <AddressForm
          open={showAddForm}
          onOpenChange={setShowAddForm}
          onSubmit={handleCreateAddress}
          isLoading={createMutation.isPending}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div role="radiogroup" className="space-y-3">
        {sortedAddresses.map((address) => (
          <div
            key={address.id}
            className={`flex items-start space-x-3 rounded-lg border p-4 cursor-pointer transition-colors ${
              selectedAddressId === address.id
                ? 'border-primary bg-primary/5'
                : 'hover:border-muted-foreground/50'
            }`}
            onClick={() => onSelect(address)}
          >
            <input type="radio" name="profile-address" value={address.id} id={address.id} checked={selectedAddressId === address.id} onChange={() => { const addr = sortedAddresses.find((a) => a.id === address.id); if (addr) onSelect(addr); }} className="size-4 shrink-0 appearance-none rounded-full border border-input shadow-xs checked:border-[5px] checked:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 mt-1" />
            <label className="text-sm font-medium flex-1 cursor-pointer" htmlFor={address.id}>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium">{address.recipientName}</span>
                {address.isDefault && (
                  <span className={cn(badgeClasses("secondary"), "text-xs")}>
                    Mặc định
                  </span>
                )}
              </div>
              {address.phone && (
                <p className="text-sm text-muted-foreground">{address.phone}</p>
              )}
              <p className="text-sm text-muted-foreground">
                {address.streetAddress}
              </p>
              <p className="text-sm text-muted-foreground">
                {address.city}
                {address.state && `, ${address.state}`}, {address.postalCode}
              </p>
              <p className="text-sm text-muted-foreground">{address.country}</p>
            </label>
            {selectedAddressId === address.id && (
              <Check className="h-5 w-5 text-primary flex-shrink-0" />
            )}
          </div>
        ))}
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => setShowAddForm(true)}
      >
        <Plus className="h-4 w-4 mr-2" />
        Thêm địa chỉ mới
      </Button>

      <AddressForm
        open={showAddForm}
        onOpenChange={setShowAddForm}
        onSubmit={handleCreateAddress}
        isLoading={createMutation.isPending}
      />
    </div>
  );
}
