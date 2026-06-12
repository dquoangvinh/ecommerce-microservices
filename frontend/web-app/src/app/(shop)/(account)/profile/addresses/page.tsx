'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  Plus,
  Loader2,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { AddressCard, AddressForm } from '@/components/profile/addresses';
import {
  useAddresses,
  useCreateAddress,
  useUpdateAddress,
  useDeleteAddress,
} from '@/hooks/use-addresses';
import type { UserAddress, CreateAddressRequest, UpdateAddressRequest } from '@/types';

export default function AddressesPage() {
  const { status } = useSession();
  const router = useRouter();

  // Modal states
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [deletingAddress, setDeletingAddress] = useState<UserAddress | null>(null);

  // Queries and mutations
  const { data: addresses, isLoading } = useAddresses();
  const createMutation = useCreateAddress();
  const updateMutation = useUpdateAddress();
  const deleteMutation = useDeleteAddress();

  // Handlers
  const handleAddClick = () => {
    setEditingAddress(null);
    setShowAddressForm(true);
  };

  const handleEditClick = (address: UserAddress) => {
    setEditingAddress(address);
    setShowAddressForm(true);
  };

  const handleDeleteClick = (address: UserAddress) => {
    setDeletingAddress(address);
  };

  const handleFormSubmit = async (data: CreateAddressRequest | UpdateAddressRequest) => {
    try {
      if (editingAddress) {
        await updateMutation.mutateAsync({
          addressId: editingAddress.id,
          request: data as UpdateAddressRequest,
        });
        toast.success('Đã cập nhật địa chỉ');
      } else {
        await createMutation.mutateAsync(data as CreateAddressRequest);
        toast.success('Đã thêm địa chỉ mới');
      }
      setShowAddressForm(false);
      setEditingAddress(null);
    } catch (error) {
      toast.error(editingAddress ? 'Không thể cập nhật địa chỉ' : 'Không thể thêm địa chỉ');
      throw error;
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAddress) return;

    try {
      await deleteMutation.mutateAsync(deletingAddress.id);
      toast.success('Đã xóa địa chỉ');
      setDeletingAddress(null);
    } catch (error) {
      toast.error('Không thể xóa địa chỉ');
    }
  };

  // Redirect if not authenticated
  if (status === 'unauthenticated') {
    router.push('/api/signin');
    return null;
  }

  if (status === 'loading' || isLoading) {
    return (
      <>
        <Skeleton className="h-6 w-32 mb-4" />
        <div className="space-y-4">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
      </>
    );
  }

  // Sort addresses: default first
  const sortedAddresses = addresses?.sort((a, b) => {
    if (a.isDefault && !b.isDefault) return -1;
    if (!a.isDefault && b.isDefault) return 1;
    return 0;
  });

  return (
    <>
      <h1 className="text-xl font-medium mb-4">Sổ địa chỉ</h1>

      <div className="bg-card rounded-lg border">
        {/* Add new address button — Tiki style */}
        <button
          onClick={handleAddClick}
          className="w-full flex items-center justify-center gap-2 py-4 text-primary hover:bg-muted/50 transition-colors border-b"
        >
          <Plus className="h-5 w-5" />
          <span className="text-sm font-medium">Thêm địa chỉ mới</span>
        </button>

        {/* Address List */}
        {!sortedAddresses || sortedAddresses.length === 0 ? (
          <div className="text-center py-12">
            <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Chưa có địa chỉ nào</p>
          </div>
        ) : (
          <div className="divide-y">
            {sortedAddresses.map((address) => (
              <div key={address.id} className="flex items-start justify-between p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm uppercase">
                      {address.recipientName}
                    </span>
                    {address.isDefault && (
                      <span className="inline-flex items-center gap-1 text-xs text-green-600 font-medium">
                        <svg className="h-3.5 w-3.5" viewBox="0 0 512 512" fill="currentColor">
                          <path d="M256 8C119.033 8 8 119.033 8 256s111.033 248 248 248 248-111.033 248-248S392.967 8 256 8zm0 48c110.532 0 200 89.451 200 200 0 110.532-89.451 200-200 200-110.532 0-200-89.451-200-200 0-110.532 89.451-200 200-200m140.204 130.267l-22.536-22.718c-4.667-4.705-12.265-4.736-16.97-.068L215.346 303.697l-59.792-60.277c-4.667-4.705-12.265-4.736-16.97-.069l-22.719 22.536c-4.705 4.667-4.736 12.265-.068 16.971l90.781 91.516c4.667 4.705 12.265 4.736 16.97.068l172.589-171.204c4.704-4.668 4.734-12.266.067-16.971z" />
                        </svg>
                        Địa chỉ mặc định
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    <span className="text-foreground/70">Địa chỉ: </span>
                    {address.streetAddress}
                    {address.ward && `, ${address.ward}`}
                    {address.state && `, ${address.state}`}
                    {address.city && `, ${address.city}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <span className="text-foreground/70">Điện thoại: </span>
                    {address.phone}
                  </p>
                </div>
                <button
                  onClick={() => handleEditClick(address)}
                  className="text-sm text-primary hover:underline shrink-0 ml-4"
                >
                  Chỉnh sửa
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Address Form Dialog */}
      <AddressForm
        open={showAddressForm}
        onOpenChange={(open) => {
          setShowAddressForm(open);
          if (!open) setEditingAddress(null);
        }}
        onSubmit={handleFormSubmit}
        address={editingAddress}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deletingAddress}
        onOpenChange={(open) => !open && setDeletingAddress(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa địa chỉ này?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa địa chỉ của{' '}
              <strong>{deletingAddress?.recipientName}</strong>? Hành động này
              không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
