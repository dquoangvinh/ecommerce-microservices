'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CreateInventoryRequest } from '@/types';

interface CreateInventoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (data: CreateInventoryRequest) => Promise<void>;
}

export function CreateInventoryDialog({
  open,
  onOpenChange,
  onConfirm,
}: CreateInventoryDialogProps) {
  const t = useTranslations('admin.inventory.createInventory');

  const [productId, setProductId] = useState('');
  const [sku, setSku] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [initialQuantity, setInitialQuantity] = useState('');
  const [reorderPoint, setReorderPoint] = useState('');
  const [reorderQuantity, setReorderQuantity] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetForm = () => {
    setProductId('');
    setSku('');
    setWarehouseId('');
    setInitialQuantity('');
    setReorderPoint('');
    setReorderQuantity('');
    setLowStockThreshold('');
  };

  const handleSubmit = async () => {
    if (!productId || !warehouseId || !initialQuantity) return;

    const data: CreateInventoryRequest = {
      productId,
      warehouseId,
      initialQuantity: parseInt(initialQuantity, 10),
      ...(sku && { sku }),
      ...(reorderPoint && { reorderPoint: parseInt(reorderPoint, 10) }),
      ...(reorderQuantity && { reorderQuantity: parseInt(reorderQuantity, 10) }),
      ...(lowStockThreshold && { lowStockThreshold: parseInt(lowStockThreshold, 10) }),
    };

    setIsSubmitting(true);
    try {
      await onConfirm(data);
      resetForm();
      onOpenChange(false);
    } catch {
      // Parent handles error toast
    } finally {
      setIsSubmitting(false);
    }
  };

  const isValid = productId.trim() && warehouseId.trim() && parseInt(initialQuantity, 10) > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md overscroll-contain">
        <DialogHeader>
          <DialogTitle className="text-balance">{t('title')}</DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Product ID */}
          <div className="space-y-1.5">
            <label htmlFor="create-inv-productId" className="text-sm font-medium">{t('productId')}</label>
            <Input
              id="create-inv-productId"
              name="productId"
              autoComplete="off"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              placeholder={t('productIdPlaceholder')}
              className="font-mono text-sm"
            />
          </div>

          {/* SKU */}
          <div className="space-y-1.5">
            <label htmlFor="create-inv-sku" className="text-sm font-medium">{t('sku')}</label>
            <Input
              id="create-inv-sku"
              name="sku"
              autoComplete="off"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder={t('skuPlaceholder')}
            />
          </div>

          {/* Warehouse ID */}
          <div className="space-y-1.5">
            <label htmlFor="create-inv-warehouseId" className="text-sm font-medium">{t('warehouse')}</label>
            <Input
              id="create-inv-warehouseId"
              name="warehouseId"
              autoComplete="off"
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              placeholder="Warehouse ID"
              className="font-mono text-sm"
            />
          </div>

          {/* Initial Quantity */}
          <div className="space-y-1.5">
            <label htmlFor="create-inv-initialQuantity" className="text-sm font-medium">{t('initialQuantity')}</label>
            <Input
              id="create-inv-initialQuantity"
              name="initialQuantity"
              autoComplete="off"
              type="number"
              min="1"
              value={initialQuantity}
              onChange={(e) => setInitialQuantity(e.target.value)}
              placeholder="0"
            />
          </div>

          {/* Reorder Point & Low Stock Threshold */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="create-inv-reorderPoint" className="text-sm font-medium">{t('reorderPoint')}</label>
              <Input
                id="create-inv-reorderPoint"
                name="reorderPoint"
                autoComplete="off"
                type="number"
                min="0"
                value={reorderPoint}
                onChange={(e) => setReorderPoint(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="create-inv-lowStockThreshold" className="text-sm font-medium">{t('lowStockThreshold')}</label>
              <Input
                id="create-inv-lowStockThreshold"
                name="lowStockThreshold"
                autoComplete="off"
                type="number"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            {t('cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!isValid || isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                {t('creating')}
              </>
            ) : (
              t('create')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
