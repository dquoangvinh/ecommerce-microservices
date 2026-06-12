'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, Plus, Minus, ArrowRight } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { InventoryStatusBadge } from './inventory-status-badge';
import type { InventoryItem, StockMovementType, AdjustStockRequest } from '@/types';

interface StockAdjustmentModalProps {
  item: InventoryItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (data: AdjustStockRequest) => Promise<void>;
  mode?: 'add' | 'remove' | 'adjust';
}

type Direction = 'add' | 'remove';

const MOVEMENT_TYPES: StockMovementType[] = [
  'STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT_PLUS', 'ADJUSTMENT_MINUS',
  'RETURN', 'DAMAGED', 'EXPIRED', 'TRANSFER_IN', 'TRANSFER_OUT',
];

const ADD_TYPES: StockMovementType[] = ['STOCK_IN', 'ADJUSTMENT_PLUS', 'RETURN', 'TRANSFER_IN'];
const REMOVE_TYPES: StockMovementType[] = ['STOCK_OUT', 'ADJUSTMENT_MINUS', 'DAMAGED', 'EXPIRED', 'TRANSFER_OUT'];

// Movement types where admin benefit from a reason: ADJUSTMENT_* (why correcting?)
// and STOCK_IN/OUT (sample/marketing, special cases). For DAMAGED/EXPIRED/RETURN/
// TRANSFER_*, the movement type IS the reason — hide the dropdown to reduce
// redundancy (Shopify contextual-field pattern; SAP EWM orthogonality principle).
const REASON_RELEVANT_TYPES: StockMovementType[] = [
  'ADJUSTMENT_PLUS', 'ADJUSTMENT_MINUS', 'STOCK_IN', 'STOCK_OUT',
];

// Reasons orthogonal to MovementType (SAP EWM / Oracle WMS convention):
// specific movement types (STOCK_IN, RETURN, DAMAGED, EXPIRED, TRANSFER_*) already
// carry their own semantic — reason field refines the "why", never duplicates it.
const REASON_KEYS = [
  'inventoryCorrection',
  'sampleMarketing',
  'other',
] as const;

export function StockAdjustmentModal({
  item,
  open,
  onOpenChange,
  onConfirm,
  mode = 'adjust',
}: StockAdjustmentModalProps) {
  const t = useTranslations('admin.inventory.adjustment');

  const [quantity, setQuantity] = useState('');
  const [movementType, setMovementType] = useState<StockMovementType>('ADJUSTMENT_PLUS');
  const [reason, setReason] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form when modal opens. Movement type is the single source of truth
  // for direction (no separate +/- control).
  useEffect(() => {
    if (open && item) {
      setQuantity('');
      setCustomNotes('');
      setReason('');

      if (mode === 'add') {
        setMovementType('STOCK_IN');
      } else if (mode === 'remove') {
        setMovementType('ADJUSTMENT_MINUS');
      } else {
        setMovementType('ADJUSTMENT_PLUS');
      }
    }
  }, [open, item, mode]);

  // Direction is DERIVED from the movement type — each StockMovementType belongs
  // to exactly one side (ADD_TYPES vs REMOVE_TYPES disjoint), so a separate +/-
  // radio carried no information not already in movementType (was redundant).
  // Single-control pattern, consistent with NetSuite / Shopify.
  const direction: Direction = ADD_TYPES.includes(movementType) ? 'add' : 'remove';

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setQuantity('');
      setCustomNotes('');
      setReason('');
    }
    onOpenChange(newOpen);
  };

  const handleConfirm = async () => {
    if (!item || !quantity) return;

    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty <= 0) return;

    if (direction === 'remove' && qty > item.quantityAvailable) {
      return;
    }

    // When reason="other", notes must carry the explanation — enforce non-empty
    // so the audit log stays meaningful.
    if (reason === 'other' && !customNotes.trim()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const reasonText = reason === 'other' ? customNotes : (reason ? t(`reasons.${reason}`) : customNotes);

      await onConfirm({
        productId: item.productId,
        warehouseId: item.warehouseId,
        quantity: qty,
        movementType,
        notes: reasonText || undefined,
      });
      handleOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!item) return null;

  const parsedQuantity = parseInt(quantity, 10) || 0;
  const newQuantity =
    direction === 'add'
      ? item.quantityAvailable + parsedQuantity
      : item.quantityAvailable - parsedQuantity;

  const isValid =
    parsedQuantity > 0 &&
    (direction !== 'remove' || parsedQuantity <= item.quantityAvailable) &&
    (reason !== 'other' || customNotes.trim().length > 0);

  const showReason = REASON_RELEVANT_TYPES.includes(movementType);

  // adjust mode = full list (single control); add/remove quick-modes = restricted.
  const filteredMovementTypes =
    mode === 'add' ? ADD_TYPES : mode === 'remove' ? REMOVE_TYPES : MOVEMENT_TYPES;

  const titleKey = mode === 'add' ? 'addStock' : mode === 'remove' ? 'removeStock' : 'adjustStock';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px] overscroll-contain">
        <DialogHeader>
          <DialogTitle className="text-balance">{t(titleKey)}</DialogTitle>
          <DialogDescription>
            {item.sku ? `SKU: ${item.sku}` : `Product ID: ${item.productId}`}
            {item.warehouseName && ` • ${item.warehouseName}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Current Stock Info */}
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div>
              <p className="text-sm text-muted-foreground">{t('currentStock')}</p>
              <p className="text-2xl font-bold tabular-nums">{item.quantityAvailable}</p>
            </div>
            <InventoryStatusBadge status={item.status} />
          </div>

          {/* The +/- radio was removed: each Movement type already implies its
              direction (ADD_TYPES vs REMOVE_TYPES), so the radio duplicated
              information and is gone. Direction is derived from movementType. */}

          {/* Movement Type */}
          <div className="space-y-2">
            <label htmlFor="movementType" className="text-sm font-medium">{t('movementType')}</label>
            <Select value={movementType} onValueChange={(v) => setMovementType(v as StockMovementType)}>
              <SelectTrigger id="movementType">
                {/* Collapsed trigger shows ONLY the concise label — the per-option
                    description stays inside the open list (SelectItem below), so
                    this trigger is 1-line, consistent with the "Lý do" select. */}
                {movementType ? (
                  <span className="truncate">{t(`movementTypes.${movementType}`)}</span>
                ) : (
                  <SelectValue placeholder={t('selectMovementType')} />
                )}
              </SelectTrigger>
              {/* position="popper" — REQUIRED: a Radix Select inside a Radix
                  Dialog does NOT open with the default "item-aligned". */}
              <SelectContent position="popper" className="min-w-[var(--radix-select-trigger-width)]">
                {filteredMovementTypes.map((mt) => (
                  <SelectItem key={mt} value={mt} textValue={t(`movementTypes.${mt}`)}>
                    <div>
                      <p className="font-medium">{t(`movementTypes.${mt}`)}</p>
                      <p className="text-xs text-muted-foreground">{t(`movementTypes.${mt}_DESC`)}</p>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Quantity */}
          <div className="space-y-2">
            <label htmlFor="quantity" className="text-sm font-medium">{t('quantity')}</label>
            <Input
              id="quantity"
              name="quantity"
              autoComplete="off"
              type="number"
              min="1"
              max={direction === 'remove' ? item.quantityAvailable : undefined}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={t('enterQuantity')}
            />
            {direction === 'remove' && parsedQuantity > item.quantityAvailable && (
              <p className="text-xs text-destructive">
                {t('exceedAvailable', { count: item.quantityAvailable })}
              </p>
            )}
          </div>

          {/* Preview New Stock */}
          {parsedQuantity > 0 && isValid && (
            <div className="flex items-center justify-center gap-4 p-3 bg-muted/50 rounded-lg">
              <div className="text-center">
                <p className="text-xs text-muted-foreground">{t('current')}</p>
                <p className="text-lg font-bold tabular-nums">{item.quantityAvailable}</p>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <div className="text-center">
                <p className="text-xs text-muted-foreground">{t('new')}</p>
                <p className={`text-lg font-bold tabular-nums ${newQuantity < 0 ? 'text-destructive' : ''}`}>
                  {newQuantity}
                </p>
              </div>
            </div>
          )}

          {/* Reason — only for movement types where it adds info beyond the type itself */}
          {showReason && (
            <div className="space-y-2">
              <label htmlFor="reason" className="text-sm font-medium">{t('reason')}</label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger id="reason">
                  <SelectValue placeholder={t('selectReason')} />
                </SelectTrigger>
                <SelectContent position="popper" className="min-w-[var(--radix-select-trigger-width)]">
                  {REASON_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t(`reasons.${key}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Notes: free-form. Required when reason='other' (explanation needed);
              otherwise optional supplementary info. Always shown so admin can
              add context regardless of movement type. */}
          <div className="space-y-2">
            <label htmlFor="notes" className="text-sm font-medium">
              {showReason && reason === 'other' ? t('notes') : t('notesOptional')}
            </label>
            <Textarea
              id="notes"
              name="notes"
              autoComplete="off"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder={t('notesPlaceholder')}
              rows={2}
            />
            {showReason && reason === 'other' && !customNotes.trim() && (
              <p className="text-xs text-destructive">{t('notesRequiredForOther')}</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isSubmitting}
          >
            {t('cancel')}
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!isValid || isSubmitting}
            variant={direction === 'remove' ? 'destructive' : 'default'}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                {t('processing')}
              </>
            ) : (
              <>
                {direction === 'add' ? (
                  <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                ) : (
                  <Minus className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                {t('submit')}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
