'use client';

import { useState, useCallback } from 'react';
import { AlertTriangle, Package, RefreshCw, Trash2, Minus, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert';
import { cn, formatCurrency, badgeClasses } from '@/lib/utils';
import type { StockCheckResult, StockValidationResult } from '@/hooks/use-stock-check';

/**
 * Props for StockValidation component
 */
export interface StockValidationProps {
  /** Stock validation result */
  validation: StockValidationResult | null;
  /** Loading state */
  isLoading?: boolean;
  /** Callback to remove item from cart */
  onRemoveItem?: (productId: string) => Promise<void>;
  /** Callback to update item quantity */
  onUpdateQuantity?: (productId: string, quantity: number) => Promise<void>;
  /** Callback to refresh stock check */
  onRefresh?: () => Promise<void>;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Stock validation display component
 * Shows stock status for all cart items during checkout
 */
export function StockValidation({
  validation,
  isLoading = false,
  onRemoveItem,
  onUpdateQuantity,
  onRefresh,
  className,
}: StockValidationProps) {
  const [processingItems, setProcessingItems] = useState<Set<string>>(new Set());

  const handleRemove = async (productId: string) => {
    if (!onRemoveItem) return;
    setProcessingItems((prev) => new Set(prev).add(productId));
    try {
      await onRemoveItem(productId);
    } finally {
      setProcessingItems((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  };

  const handleReduceQuantity = async (item: StockCheckResult) => {
    if (!onUpdateQuantity || item.availableQuantity <= 0) return;
    setProcessingItems((prev) => new Set(prev).add(item.productId));
    try {
      await onUpdateQuantity(item.productId, item.availableQuantity);
    } finally {
      setProcessingItems((prev) => {
        const next = new Set(prev);
        next.delete(item.productId);
        return next;
      });
    }
  };

  if (!validation) {
    return null;
  }

  const { hasOutOfStock, hasLowStock, items } = validation;

  if (!hasOutOfStock && !hasLowStock) {
    return (
      <div className={cn('flex items-center gap-2 text-sm text-green-600', className)}>
        <CheckCircle2 className="h-4 w-4" />
        <span>Tat ca san pham deu con hang</span>
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* Header with refresh button */}
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-muted-foreground">
          Tinh trang ton kho
        </h4>
        {onRefresh && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-8 px-2 text-xs"
          >
            <RefreshCw className={cn('h-3 w-3 mr-1', isLoading && 'animate-spin')} />
            Kiem tra lai
          </Button>
        )}
      </div>

      {/* Stock status list */}
      <div className="space-y-2">
        {items.map((item) => (
          <StockItemStatus
            key={item.productId}
            item={item}
            isProcessing={processingItems.has(item.productId)}
            onRemove={() => handleRemove(item.productId)}
            onReduceQuantity={() => handleReduceQuantity(item)}
          />
        ))}
      </div>

      {/* Last updated */}
      <p className="text-xs text-muted-foreground">
        Cap nhat luc: {new Date(validation.timestamp).toLocaleTimeString('vi-VN')}
      </p>
    </div>
  );
}

/**
 * Individual stock item status
 */
interface StockItemStatusProps {
  item: StockCheckResult;
  isProcessing?: boolean;
  onRemove?: () => void;
  onReduceQuantity?: () => void;
}

function StockItemStatus({
  item,
  isProcessing = false,
  onRemove,
  onReduceQuantity,
}: StockItemStatusProps) {
  const { productName, status, requestedQuantity, availableQuantity } = item;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 p-3 rounded-lg border',
        status === 'out_of_stock' && 'border-destructive/50 bg-destructive/5',
        status === 'low_stock' && 'border-yellow-500/50 bg-yellow-50',
        status === 'in_stock' && 'border-green-500/50 bg-green-50',
        isProcessing && 'opacity-50'
      )}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{productName}</p>
        <div className="flex items-center gap-2 mt-1">
          <StockStatusBadge status={status} />
          <span className="text-xs text-muted-foreground">
            {status === 'out_of_stock'
              ? 'Het hang'
              : `Con ${availableQuantity} san pham`}
          </span>
        </div>
        {status !== 'in_stock' && requestedQuantity > availableQuantity && (
          <p className="text-xs text-muted-foreground mt-1">
            Yeu cau: {requestedQuantity} | Co san: {availableQuantity}
          </p>
        )}
      </div>

      {/* Action buttons */}
      {status !== 'in_stock' && (
        <div className="flex items-center gap-1">
          {status === 'out_of_stock' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRemove}
              disabled={isProcessing}
              className="h-8 px-2 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : (
            availableQuantity > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onReduceQuantity}
                disabled={isProcessing}
                className="h-8 px-2 text-xs"
              >
                <Minus className="h-3 w-3 mr-1" />
                Giam xuong {availableQuantity}
              </Button>
            )
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Stock status badge
 */
export function StockStatusBadge({ status }: { status: StockCheckResult['status'] }) {
  const config = {
    in_stock: {
      label: 'Con hang',
      variant: 'outline' as const,
      className: 'border-green-500 text-green-700 bg-green-50',
    },
    low_stock: {
      label: 'Sap het',
      variant: 'outline' as const,
      className: 'border-yellow-500 text-yellow-700 bg-yellow-50',
    },
    out_of_stock: {
      label: 'Het hang',
      variant: 'destructive' as const,
      className: '',
    },
  };

  const { label, variant, className } = config[status];

  return (
    <span className={cn(badgeClasses(variant), 'text-xs', className)}>
      {label}
    </span>
  );
}

/**
 * Props for StockWarningBanner
 */
export interface StockWarningBannerProps {
  /** Validation result */
  validation: StockValidationResult | null;
  /** Callback when user clicks to view details */
  onViewDetails?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Compact banner showing stock warnings
 */
export function StockWarningBanner({
  validation,
  onViewDetails,
  className,
}: StockWarningBannerProps) {
  if (!validation || (!validation.hasOutOfStock && !validation.hasLowStock)) {
    return null;
  }

  const { hasOutOfStock, hasLowStock, outOfStockItems, lowStockItems } = validation;

  const variant = hasOutOfStock ? 'destructive' : 'default';
  const Icon = hasOutOfStock ? XCircle : AlertTriangle;
  const title = hasOutOfStock
    ? 'Co san pham het hang'
    : 'Mot so san pham sap het';
  const description = hasOutOfStock
    ? `${outOfStockItems.length} san pham trong gio hang da het hang`
    : `${lowStockItems.length} san pham chi con it hang`;

  return (
    <Alert variant={variant} className={cn('cursor-pointer', className)} onClick={onViewDetails}>
      <Icon className="h-4 w-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex items-center justify-between">
        <span>{description}</span>
        {onViewDetails && (
          <Button variant="link" size="sm" className="h-auto p-0 text-xs">
            Xem chi tiet
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

/**
 * Props for OutOfStockModal
 */
export interface OutOfStockModalProps {
  /** Whether modal is open */
  open: boolean;
  /** Callback to close modal */
  onOpenChange: (open: boolean) => void;
  /** Stock validation result */
  validation: StockValidationResult | null;
  /** Callback to remove item */
  onRemoveItem?: (productId: string) => Promise<void>;
  /** Callback to update quantity */
  onUpdateQuantity?: (productId: string, quantity: number) => Promise<void>;
  /** Callback when user acknowledges and continues */
  onContinue?: () => void;
  /** Loading state */
  isLoading?: boolean;
}

/**
 * Modal for handling out of stock items
 */
export function OutOfStockModal({
  open,
  onOpenChange,
  validation,
  onRemoveItem,
  onUpdateQuantity,
  onContinue,
  isLoading = false,
}: OutOfStockModalProps) {
  const [processingItems, setProcessingItems] = useState<Set<string>>(new Set());

  const handleRemoveAll = async () => {
    if (!onRemoveItem || !validation) return;
    const items = validation.outOfStockItems;

    for (const item of items) {
      setProcessingItems((prev) => new Set(prev).add(item.productId));
      try {
        await onRemoveItem(item.productId);
      } finally {
        setProcessingItems((prev) => {
          const next = new Set(prev);
          next.delete(item.productId);
          return next;
        });
      }
    }
  };

  const handleAdjustAll = async () => {
    if (!onUpdateQuantity || !validation) return;
    const items = validation.items.filter(
      (i) => !i.isAvailable && i.availableQuantity > 0
    );

    for (const item of items) {
      setProcessingItems((prev) => new Set(prev).add(item.productId));
      try {
        await onUpdateQuantity(item.productId, item.availableQuantity);
      } finally {
        setProcessingItems((prev) => {
          const next = new Set(prev);
          next.delete(item.productId);
          return next;
        });
      }
    }
  };

  const canContinue =
    validation?.items.every((i) => i.isAvailable || i.availableQuantity > 0) ?? false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Van de ton kho
          </DialogTitle>
          <DialogDescription>
            Mot so san pham trong gio hang khong con du so luong. Vui long chon
            cach xu ly:
          </DialogDescription>
        </DialogHeader>

        {validation && (
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {validation.items
              .filter((item) => !item.isAvailable)
              .map((item) => (
                <div
                  key={item.productId}
                  className={cn(
                    'flex items-center justify-between gap-3 p-3 rounded-lg',
                    item.status === 'out_of_stock'
                      ? 'bg-destructive/10'
                      : 'bg-yellow-50'
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      Yeu cau: {item.requestedQuantity} | Co: {item.availableQuantity}
                    </p>
                  </div>
                  <StockStatusBadge status={item.status} />
                </div>
              ))}
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {validation?.hasOutOfStock && (
            <Button
              variant="destructive"
              onClick={handleRemoveAll}
              disabled={isLoading || processingItems.size > 0}
              className="w-full"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Xoa san pham het hang ({validation.outOfStockItems.length})
            </Button>
          )}

          {validation?.items.some((i) => !i.isAvailable && i.availableQuantity > 0) && (
            <Button
              variant="outline"
              onClick={handleAdjustAll}
              disabled={isLoading || processingItems.size > 0}
              className="w-full"
            >
              <Minus className="h-4 w-4 mr-2" />
              Dieu chinh so luong theo ton kho
            </Button>
          )}

          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="w-full"
          >
            <Clock className="h-4 w-4 mr-2" />
            De lai, cho hang ve
          </Button>

          {canContinue && onContinue && (
            <Button onClick={onContinue} className="w-full">
              Tiep tuc thanh toan
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Real-time stock indicator for individual product
 */
export interface RealTimeStockIndicatorProps {
  /** Stock status */
  status: StockCheckResult['status'];
  /** Available quantity */
  availableQuantity: number;
  /** Requested quantity */
  requestedQuantity?: number;
  /** Show quantity text */
  showQuantity?: boolean;
  /** Additional CSS classes */
  className?: string;
}

export function RealTimeStockIndicator({
  status,
  availableQuantity,
  requestedQuantity,
  showQuantity = true,
  className,
}: RealTimeStockIndicatorProps) {
  const config = {
    in_stock: {
      icon: CheckCircle2,
      text: 'Con hang',
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    low_stock: {
      icon: AlertTriangle,
      text: `Chi con ${availableQuantity}`,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100',
    },
    out_of_stock: {
      icon: XCircle,
      text: 'Het hang',
      color: 'text-destructive',
      bgColor: 'bg-destructive/10',
    },
  };

  const { icon: Icon, text, color, bgColor } = config[status];
  const hasQuantityIssue =
    requestedQuantity !== undefined && requestedQuantity > availableQuantity;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium',
        bgColor,
        color,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {showQuantity && (
        <span>
          {hasQuantityIssue
            ? `Chi con ${availableQuantity} (yeu cau ${requestedQuantity})`
            : text}
        </span>
      )}
    </div>
  );
}

export default StockValidation;
