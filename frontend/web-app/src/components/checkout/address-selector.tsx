'use client';

import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import {
  MapPin,
  Plus,
  Pencil,
  Loader2,
  Star,
  Phone,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { VIETNAM_PROVINCES } from '@/data/vietnam-provinces';
import {
  useAddresses,
  useCreateAddress,
  useUpdateAddress,
  useDeleteAddress,
} from '@/hooks/use-addresses';
import type { UserAddress, CreateAddressRequest, UpdateAddressRequest } from '@/types';
import { toast } from 'sonner';

// Validation schema — Province dropdown + detailed address text field
const createAddressFormSchema = (t: (key: string) => string) =>
  z.object({
    recipientName: z.string().min(2, t('validation.fullNameMin')),
    phone: z.string().min(10, t('validation.phoneInvalid')),
    province: z.string().min(1, t('validation.provinceRequired')),
    streetAddress: z.string().min(5, t('validation.addressMin')),
    isDefault: z.boolean().optional(),
  });

type AddressFormData = z.infer<ReturnType<typeof createAddressFormSchema>>;

interface AddressSelectorProps {
  onSelect: (address: UserAddress) => void;
  selectedAddressId?: string;
  className?: string;
  addressType?: 'SHIPPING' | 'BILLING';
}

/**
 * AddressSelector component for checkout.
 * - Shows saved addresses as selectable cards
 * - Auto-selects default address on load
 * - "Add new address" button that expands inline form
 * - Edit button on each address card
 * - Province dropdown (static data) + detailed address text field
 */
export function AddressSelector({
  onSelect,
  selectedAddressId,
  className,
  addressType = 'SHIPPING',
}: AddressSelectorProps) {
  const t = useTranslations('address');
  const tCommon = useTranslations('common');

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [hasAutoSelected, setHasAutoSelected] = useState(false);

  // Fetch addresses
  const { data: addresses, isLoading, error } = useAddresses();

  // Mutations
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();

  // Form with translated validation
  const addressFormSchema = createAddressFormSchema(t);
  const form = useForm<AddressFormData>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      recipientName: '',
      phone: '',
      province: '',
      streetAddress: '',
      isDefault: false,
    },
  });

  // Auto-select default address on load
  useEffect(() => {
    if (!hasAutoSelected && addresses && addresses.length > 0 && !selectedAddressId) {
      const defaultAddress = addresses.find((addr) => addr.isDefault);
      const addressToSelect = defaultAddress || addresses[0];
      onSelect(addressToSelect);
      setHasAutoSelected(true);
    }
  }, [addresses, selectedAddressId, onSelect, hasAutoSelected]);

  // Auto-show add form when user has no addresses (Baymard/Shopee pattern)
  useEffect(() => {
    if (!isLoading && addresses && addresses.length === 0) {
      setShowAddForm(true);
    }
  }, [isLoading, addresses]);

  // Reset form when opening add form
  const handleOpenAddForm = useCallback(() => {
    form.reset({
      recipientName: '',
      phone: '',
      province: '',
      streetAddress: '',
      isDefault: false,
    });
    setShowAddForm(true);
  }, [form]);

  // Open edit dialog with address data
  const handleEditAddress = useCallback(
    (address: UserAddress) => {
      form.reset({
        recipientName: address.recipientName,
        phone: address.phone || '',
        province: address.city || '',
        streetAddress: address.streetAddress,
        isDefault: address.isDefault,
      });
      setEditingAddress(address);
    },
    [form]
  );

  // Handle form submit for create
  const handleCreateSubmit = async (data: AddressFormData) => {
    try {
      const request: CreateAddressRequest = {
        type: addressType,
        recipientName: data.recipientName,
        phone: data.phone,
        streetAddress: data.streetAddress,
        city: data.province,
        state: '',
        ward: '',
        country: 'Vietnam',
        isDefault: data.isDefault,
      };

      const newAddress = await createAddress.mutateAsync(request);
      toast.success(t('toast.addSuccess'));
      setShowAddForm(false);
      form.reset();

      if (newAddress) {
        onSelect(newAddress);
      }
    } catch (err) {
      console.error('Failed to create address:', err);
      toast.error(t('toast.addError'));
    }
  };

  // Handle form submit for update
  const handleUpdateSubmit = async (data: AddressFormData) => {
    if (!editingAddress) return;

    try {
      const request: UpdateAddressRequest = {
        type: addressType,
        recipientName: data.recipientName,
        phone: data.phone,
        streetAddress: data.streetAddress,
        city: data.province,
        state: '',
        ward: '',
        country: 'Vietnam',
        isDefault: data.isDefault,
      };

      const updatedAddress = await updateAddress.mutateAsync({
        addressId: editingAddress.id,
        request,
      });
      toast.success(t('toast.updateSuccess'));
      setEditingAddress(null);
      form.reset();

      if (updatedAddress && selectedAddressId === editingAddress.id) {
        onSelect(updatedAddress);
      }
    } catch (err) {
      console.error('Failed to update address:', err);
      toast.error(t('toast.updateError'));
    }
  };

  // Handle delete address
  const handleDeleteAddress = async (addressId: string) => {
    try {
      await deleteAddress.mutateAsync(addressId);
      toast.success(t('toast.deleteSuccess'));

      if (selectedAddressId === addressId && addresses) {
        const remainingAddresses = addresses.filter((a) => a.id !== addressId);
        if (remainingAddresses.length > 0) {
          const defaultAddr = remainingAddresses.find((a) => a.isDefault);
          onSelect(defaultAddr || remainingAddresses[0]);
        }
      }
    } catch (err) {
      console.error('Failed to delete address:', err);
      toast.error(t('toast.deleteError'));
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className={cn('space-y-4', className)}>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-5" />
          <Skeleton className="h-6 w-32" />
        </div>
        <div className="grid gap-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "border-destructive", className)}>
        <div className="px-6 pt-6">
          <p className="text-destructive text-sm">
            {t('loadError')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Address list as radio group */}
      {addresses && addresses.length > 0 && (
        <div role="radiogroup" className="grid gap-3">
          {addresses.map((address) => (
            <AddressCard
              key={address.id}
              address={address}
              isSelected={selectedAddressId === address.id}
              onEdit={() => handleEditAddress(address)}
              onDelete={() => handleDeleteAddress(address.id)}
              onSelectAddress={(id) => {
                const selected = addresses.find((a) => a.id === id);
                if (selected) {
                  onSelect(selected);
                }
              }}
              isDeleting={deleteAddress.isPending}
              t={t}
              tCommon={tCommon}
            />
          ))}
        </div>
      )}

      {/* Add new address button/form */}
      {!showAddForm ? (
        <Button
          type="button"
          variant="outline"
          onClick={handleOpenAddForm}
          className="w-full"
        >
          <Plus className="h-4 w-4 mr-2" />
          {t('add')}
        </Button>
      ) : (
        <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "animate-in fade-in-0 slide-in-from-top-2 duration-200")}>
          <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
            <div className="leading-none font-semibold text-lg flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              {t('addTitle')}
            </div>
            <div className="text-muted-foreground text-sm">
              {t('addSubtitle')}
            </div>
          </div>
          <div className="px-6">
            <AddressForm
              form={form}
              onSubmit={handleCreateSubmit}
              onCancel={() => {
                setShowAddForm(false);
                form.reset();
              }}
              isSubmitting={createAddress.isPending}
              submitLabel={t('add')}
              t={t}
              tCommon={tCommon}
            />
          </div>
        </div>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editingAddress} onOpenChange={(open) => !open && setEditingAddress(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5" />
              {t('editTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('editSubtitle')}
            </DialogDescription>
          </DialogHeader>
          <AddressForm
            form={form}
            onSubmit={handleUpdateSubmit}
            onCancel={() => {
              setEditingAddress(null);
              form.reset();
            }}
            isSubmitting={updateAddress.isPending}
            submitLabel={tCommon('update')}
            t={t}
            tCommon={tCommon}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ==================== Sub-components ====================

interface AddressCardProps {
  address: UserAddress;
  isSelected: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onSelectAddress: (id: string) => void;
  isDeleting: boolean;
  t: (key: string) => string;
  tCommon: (key: string) => string;
}

function AddressCard({
  address,
  isSelected,
  onEdit,
  onDelete,
  onSelectAddress,
  isDeleting,
  t,
  tCommon,
}: AddressCardProps) {
  return (
    <label
      className={cn(
        'relative flex items-start gap-4 p-4 rounded-lg border cursor-pointer transition-all',
        isSelected
          ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
          : 'hover:border-muted-foreground/50'
      )}
    >
      <input
        type="radio"
        name="checkout-address"
        value={address.id}
        checked={isSelected}
        onChange={() => onSelectAddress(address.id)}
        className="size-4 shrink-0 appearance-none rounded-full border border-input shadow-xs checked:border-[5px] checked:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium">{address.recipientName}</span>
          {address.isDefault && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-primary/10 text-primary">
              <Star className="h-3 w-3" />
              {t('default')}
            </span>
          )}
        </div>
        {address.phone && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground mb-1">
            <Phone className="h-3 w-3" />
            {address.phone}
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          {address.streetAddress}
          {address.city && `, ${address.city}`}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEdit();
          }}
          className="h-8 w-8 p-0"
        >
          <Pencil className="h-4 w-4" />
          <span className="sr-only">{tCommon('edit')}</span>
        </Button>
        {!address.isDefault && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDelete();
            }}
            disabled={isDeleting}
            className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
            title={tCommon('delete')}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <X className="h-4 w-4" />
            )}
            <span className="sr-only">{tCommon('delete')}</span>
          </Button>
        )}
      </div>
    </label>
  );
}

interface AddressFormProps {
  form: ReturnType<typeof useForm<AddressFormData>>;
  onSubmit: (data: AddressFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  submitLabel: string;
  t: (key: string) => string;
  tCommon: (key: string) => string;
}

/**
 * AddressForm — Simplified Vietnam address:
 * Row 1: Name | Phone
 * Row 2: Province dropdown (static data)
 * Row 3: Detailed address (street, district, ward — free text)
 */
function AddressForm({
  form,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
  t,
  tCommon,
}: AddressFormProps) {
  return (
    <Form {...form}>
      <div className="space-y-4">
        {/* Row 1: Name | Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="recipientName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('form.fullName')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('form.fullNamePlaceholder')} autoComplete="name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('form.phone')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('form.phonePlaceholder')} type="tel" autoComplete="tel" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Row 2: Province dropdown (static data) */}
        <FormField
          control={form.control}
          name="province"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('form.city')}</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('form.cityPlaceholder')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {VIETNAM_PROVINCES.map((p) => (
                    <SelectItem key={p.code} value={p.name}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Row 3: Detailed address (street, district, ward) */}
        <FormField
          control={form.control}
          name="streetAddress"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('form.address')}</FormLabel>
              <FormControl>
                <Input placeholder={t('form.addressPlaceholder')} autoComplete="street-address" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Set as default */}
        <FormField
          control={form.control}
          name="isDefault"
          render={({ field }) => (
            <FormItem className="flex items-center space-x-2">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  id="isDefault"
                />
              </FormControl>
              <FormLabel htmlFor="isDefault" className="text-sm font-normal cursor-pointer !mt-0">
                {t('setAsDefaultBtn')}
              </FormLabel>
            </FormItem>
          )}
        />

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={form.handleSubmit(onSubmit)}
          >
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {submitLabel}
          </Button>
        </div>
      </div>
    </Form>
  );
}

export default AddressSelector;
