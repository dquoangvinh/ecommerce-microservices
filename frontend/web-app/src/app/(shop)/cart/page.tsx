'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Trash2, Plus, Minus, ShoppingBag, ShoppingCart, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCurrency } from '@/lib/utils';
import { useCart } from '@/hooks/use-cart';
import { useStockCheck } from '@/hooks/use-stock-check';
import { CartRecommendations, RecentlyViewed } from '@/components/recommendations';
import { inventoryApi } from '@/lib/api/inventory';

export default function CartPage() {
  const router = useRouter();
  const t = useTranslations('product');
  const tCart = useTranslations('cart');
  const {
    items,
    isEmpty,
    isLoading,
    isAuthenticated,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const { getItemStock, validation } = useStockCheck(items, {
    enablePolling: true,
    pollingInterval: 30000,
  });

  const hasOutOfStock = validation?.hasOutOfStock ?? false;

  const [removingId, setRemovingId] = useState<string | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Checkbox selection state — all items selected by default.
  // Synced during render (no useEffect) per React best practice:
  // https://react.dev/learn/you-might-not-need-an-effect
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() =>
    new Set(items.map(i => i.productId))
  );

  // Sync selectedIds with cart items during render phase (no effect needed).
  // Auto-selects newly added items, removes IDs no longer in cart.
  const prevItemIdsRef = useRef<string>('');
  const currentItemIds = new Set(items.map(i => i.productId));
  const itemIdsKey = items.map(i => i.productId).join(',');
  if (itemIdsKey !== prevItemIdsRef.current) {
    prevItemIdsRef.current = itemIdsKey;
    let needsUpdate = false;
    const next = new Set(selectedIds);
    for (const id of currentItemIds) {
      if (!next.has(id)) { next.add(id); needsUpdate = true; }
    }
    for (const id of next) {
      if (!currentItemIds.has(id)) { next.delete(id); needsUpdate = true; }
    }
    if (needsUpdate) {
      setSelectedIds(next);
    }
  }

  // Selection-aware calculations
  const selectedItems = items.filter(i => selectedIds.has(i.productId));
  const selectedSubtotal = selectedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const isAllSelected = items.length > 0 && selectedIds.size === items.length;
  const isIndeterminate = selectedIds.size > 0 && selectedIds.size < items.length;

  const handleToggleAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map(i => i.productId)));
    }
  };

  const handleToggleItem = (productId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const handleUpdateQuantity = (productId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    const stock = getItemStock(productId);
    if (stock && newQuantity > stock.availableQuantity) {
      toast.error(t('exceedsStock', { max: stock.availableQuantity }));
      return;
    }
    updateQuantity(productId, newQuantity);
  };

  const handleRemoveItem = (productId: string) => {
    setRemovingId(productId);
    removeItem(productId);
    toast.success(tCart('removeSuccess'));
    setRemovingId(null);
  };

  const handleClearCart = () => {
    clearCart();
    toast.success(tCart('clearSuccess'));
  };

  const handleCheckout = async () => {
    if (selectedItems.length === 0) {
      toast.error(tCart('noItemsSelected'));
      return;
    }

    setIsCheckingOut(true);
    try {
      const productIds = selectedItems.map(item => item.productId);
      const availabilities = await inventoryApi.batchCheckAvailability(productIds);

      const outOfStockItems = selectedItems.filter(item => {
        const stock = availabilities[item.productId];
        return !stock || stock.totalAvailable === 0;
      });

      if (outOfStockItems.length > 0) {
        toast.error(tCart('stockCheckFailed'), {
          description: tCart('itemsOutOfStock', { count: outOfStockItems.length }),
        });
        return;
      }

      const insufficientItems = selectedItems.filter(item => {
        const stock = availabilities[item.productId];
        return stock && stock.totalAvailable > 0 && stock.totalAvailable < item.quantity;
      });

      if (insufficientItems.length > 0) {
        const details = insufficientItems
          .map(item => `${item.productName}: ${tCart('remaining', { count: availabilities[item.productId].totalAvailable })}`)
          .join(', ');
        toast.error(tCart('stockInsufficient'), { description: details });
        return;
      }

      // Store selected IDs for checkout if partial selection
      if (selectedIds.size !== items.length) {
        sessionStorage.setItem('cart-selected-items', JSON.stringify([...selectedIds]));
      } else {
        sessionStorage.removeItem('cart-selected-items');
      }

      router.push('/checkout');
    } catch {
      router.push('/checkout');
    } finally {
      setIsCheckingOut(false);
    }
  };

  // ─── Loading state ───
  if (isLoading) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-6">
        <Skeleton className="h-7 w-32 mb-4" />
        <div className="flex flex-col lg:flex-row gap-5">
          <div className="flex-1 min-w-0">
            <div className="bg-white rounded-lg shadow-sm">
              <div className="hidden lg:flex items-center gap-4 px-4 py-3 border-b">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 w-40" />
              </div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="px-4 py-4 border-b last:border-b-0">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-4 w-4 shrink-0" />
                    <Skeleton className="h-20 w-20 rounded-md shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                    <Skeleton className="h-4 w-20 hidden lg:block" />
                    <Skeleton className="h-8 w-24 hidden lg:block" />
                    <Skeleton className="h-4 w-20 hidden lg:block" />
                    <Skeleton className="h-4 w-4 hidden lg:block" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="w-full lg:w-[320px] shrink-0">
            <div className="bg-white rounded-lg shadow-sm p-4 space-y-4">
              <Skeleton className="h-4 w-48" />
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
              <Skeleton className="h-px w-full" />
              <div className="flex justify-between">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-6 w-24" />
              </div>
              <Skeleton className="h-11 w-full rounded-md" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── Unauthenticated ───
  if (!isAuthenticated) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-16">
        <div className="max-w-md mx-auto text-center">
          <div className="mb-6 flex justify-center">
            <div className="h-24 w-24 rounded-full bg-muted flex items-center justify-center">
              <ShoppingCart className="h-12 w-12 text-muted-foreground" />
            </div>
          </div>
          <h1 className="text-2xl font-bold mb-2">{tCart('loginRequired')}</h1>
          <p className="text-muted-foreground mb-6">
            {tCart('loginRequiredDesc')}
          </p>
          <Link href="/login?callbackUrl=/cart">
            <Button size="lg">{tCart('login')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  // ─── Empty cart ───
  if (isEmpty) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-6" data-testid="cart-empty">
        <div className="bg-white rounded-lg shadow-sm py-16 mb-6">
          <div className="max-w-md mx-auto text-center">
            <div className="mb-6 flex justify-center">
              <div className="h-24 w-24 rounded-full bg-muted flex items-center justify-center">
                <ShoppingBag className="h-12 w-12 text-muted-foreground" />
              </div>
            </div>
            <h1 className="text-2xl font-bold mb-2">{tCart('empty')}</h1>
            <p className="text-muted-foreground mb-6">
              {tCart('emptyDesc')}
            </p>
            <Link href="/products">
              <Button size="lg">{tCart('shopNow')}</Button>
            </Link>
          </div>
        </div>

        {/* Sản phẩm bạn quan tâm — like Tiki's empty cart */}
        <RecentlyViewed limit={12} />
      </div>
    );
  }

  // ─── Main cart content ───
  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6" data-testid="cart-page">
      <h1 className="text-xl font-bold mb-4">{tCart('title')}</h1>

      <div className="flex flex-col lg:flex-row gap-5">
        {/* ===== LEFT: Cart Items ===== */}
        <div className="flex-1 min-w-0" data-testid="cart-items">
          {/* ── Select All Bar (separate card) ── */}
          <div className="bg-white rounded-lg shadow-sm mb-3">
            {/* Desktop */}
            <div className="hidden lg:grid grid-cols-[auto_1fr_140px_130px_130px_auto] items-center gap-4 px-4 py-3">
              <Checkbox
                checked={isIndeterminate ? 'indeterminate' : isAllSelected}
                onCheckedChange={handleToggleAll}
                aria-label={tCart('selectAll', { count: items.length })}
              />
              <span className="text-sm font-medium">
                {tCart('selectAll', { count: items.length })}
              </span>
              <span className="text-sm text-muted-foreground text-center">
                {tCart('unitPrice')}
              </span>
              <span className="text-sm text-muted-foreground text-center">
                {tCart('quantity')}
              </span>
              <span className="text-sm text-muted-foreground text-center">
                {tCart('lineTotal')}
              </span>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                    aria-label={tCart('clearAll')}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{tCart('clearConfirmTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>{tCart('clearConfirmDesc')}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{tCart('cancel')}</AlertDialogCancel>
                    <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={handleClearCart}>
                      {tCart('clearAll')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            {/* Mobile */}
            <div className="lg:hidden flex items-center gap-3 px-4 py-3">
              <Checkbox
                checked={isIndeterminate ? 'indeterminate' : isAllSelected}
                onCheckedChange={handleToggleAll}
              />
              <span className="text-sm font-medium flex-1">
                {tCart('selectAll', { count: items.length })}
              </span>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    className="p-1 text-muted-foreground hover:text-destructive"
                    aria-label={tCart('clearAll')}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{tCart('clearConfirmTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>{tCart('clearConfirmDesc')}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{tCart('cancel')}</AlertDialogCancel>
                    <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={handleClearCart}>
                      {tCart('clearAll')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          {/* ── Items Card ── */}
          <div className="bg-white rounded-lg shadow-sm">
            {/* ── Item Rows ── */}
            {items.map((item, index) => {
              const stock = getItemStock(item.productId);
              const isOutOfStock = stock?.status === 'out_of_stock';
              const atMax = stock ? item.quantity >= stock.availableQuantity : false;
              const isSelected = selectedIds.has(item.productId);
              const lineTotal = item.price * item.quantity;

              return (
                <div key={item.productId}>
                  {index > 0 && <Separator />}

                  {/* Desktop row */}
                  <div
                    data-testid="cart-item"
                    className={cn(
                      'hidden lg:grid grid-cols-[auto_1fr_140px_130px_130px_auto] items-center gap-4 px-4 py-4 transition-opacity',
                      removingId === item.productId && 'opacity-50',
                      isOutOfStock && 'bg-red-50/50'
                    )}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleToggleItem(item.productId)}
                      disabled={isOutOfStock}
                    />

                    {/* Image + Name */}
                    <div className="flex items-center gap-3 min-w-0">
                      <Link href={`/products/${item.productSlug}`} className="shrink-0 relative">
                        <div className={cn(
                          'h-20 w-20 rounded-md bg-muted overflow-hidden',
                          isOutOfStock && 'opacity-50'
                        )}>
                          {item.productImage ? (
                            <Image
                              src={item.productImage}
                              alt={item.productName}
                              width={80}
                              height={80}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center">
                              <ShoppingBag className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        {isOutOfStock && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-md">
                            <span className="text-white text-xs font-bold">{t('outOfStock')}</span>
                          </div>
                        )}
                      </Link>
                      <Link href={`/products/${item.productSlug}`} className="min-w-0">
                        <h3 className="font-medium text-sm hover:text-primary transition-colors line-clamp-2">
                          {item.productName}
                        </h3>
                      </Link>
                    </div>

                    {/* Unit Price */}
                    <span className="text-sm text-center">
                      {formatCurrency(item.price, 'VND', 'vi-VN')}
                    </span>

                    {/* Quantity Selector */}
                    <div className="flex items-center justify-center">
                      <div className="flex items-center border rounded-md">
                        <button
                          className="h-8 w-8 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
                          onClick={() => handleUpdateQuantity(item.productId, item.quantity - 1)}
                          disabled={item.quantity <= 1 || isOutOfStock}
                          aria-label={tCart('decreaseQuantity')}
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <Input
                          type="text"
                          inputMode="numeric"
                          name="quantity"
                          autoComplete="off"
                          value={item.quantity}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!isNaN(val) && val >= 1) {
                              handleUpdateQuantity(item.productId, val);
                            }
                          }}
                          className="h-8 w-10 text-center border-x border-y-0 rounded-none text-sm p-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          disabled={isOutOfStock}
                          aria-label={tCart('quantity')}
                        />
                        <button
                          className="h-8 w-8 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
                          onClick={() => handleUpdateQuantity(item.productId, item.quantity + 1)}
                          disabled={isOutOfStock || atMax}
                          aria-label={tCart('increaseQuantity')}
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Line Total */}
                    <span className="text-sm font-semibold text-red-500 text-center">
                      {formatCurrency(lineTotal, 'VND', 'vi-VN')}
                    </span>

                    {/* Delete */}
                    <button
                      onClick={() => handleRemoveItem(item.productId)}
                      className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                      aria-label={tCart('removeItem')}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Mobile row */}
                  <div
                    data-testid="cart-item-mobile"
                    className={cn(
                      'lg:hidden px-4 py-3 transition-opacity',
                      removingId === item.productId && 'opacity-50',
                      isOutOfStock && 'bg-red-50/50'
                    )}
                  >
                    <div className="flex gap-3">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => handleToggleItem(item.productId)}
                        disabled={isOutOfStock}
                        className="mt-1"
                      />
                      <Link href={`/products/${item.productSlug}`} className="shrink-0 relative">
                        <div className={cn(
                          'h-20 w-20 rounded-md bg-muted overflow-hidden',
                          isOutOfStock && 'opacity-50'
                        )}>
                          {item.productImage ? (
                            <Image
                              src={item.productImage}
                              alt={item.productName}
                              width={80}
                              height={80}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center">
                              <ShoppingBag className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        {isOutOfStock && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-md">
                            <span className="text-white text-xs font-bold">{t('outOfStock')}</span>
                          </div>
                        )}
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link href={`/products/${item.productSlug}`}>
                          <h3 className="font-medium text-sm hover:text-primary line-clamp-2">
                            {item.productName}
                          </h3>
                        </Link>
                        <p className="text-sm font-semibold text-red-500 mt-1">
                          {formatCurrency(item.price, 'VND', 'vi-VN')}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center border rounded-md">
                            <button
                              className="h-7 w-7 flex items-center justify-center text-muted-foreground disabled:opacity-50"
                              onClick={() => handleUpdateQuantity(item.productId, item.quantity - 1)}
                              disabled={item.quantity <= 1 || isOutOfStock}
                              aria-label={tCart('decreaseQuantity')}
                            >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <span className="w-8 text-center text-sm tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              className="h-7 w-7 flex items-center justify-center text-muted-foreground disabled:opacity-50"
                              onClick={() => handleUpdateQuantity(item.productId, item.quantity + 1)}
                              disabled={isOutOfStock || atMax}
                              aria-label={tCart('increaseQuantity')}
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            onClick={() => handleRemoveItem(item.productId)}
                            className="p-1 text-muted-foreground hover:text-destructive"
                            aria-label={tCart('removeItem')}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

          </div>

          {/* Continue Shopping */}
          <div className="pt-4">
            <Link href="/products">
              <Button variant="outline">
                <ShoppingBag className="h-4 w-4 mr-2" aria-hidden="true" />
                {tCart('continueShopping')}
              </Button>
            </Link>
          </div>

          {/* Cart Recommendations */}
          <CartRecommendations className="pt-4" />
        </div>

        {/* ===== RIGHT: Order Summary (Tiki style) ===== */}
        <div className="w-full lg:w-[320px] shrink-0">
          <div className="bg-white rounded-lg shadow-sm p-4 lg:sticky lg:top-24 space-y-4">
            {/* Tổng tiền hàng */}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{tCart('totalItems')}</span>
              <span>{formatCurrency(selectedSubtotal, 'VND', 'vi-VN')}</span>
            </div>

            <Separator />

            {/* Tổng tiền thanh toán */}
            <div className="flex justify-between items-baseline">
              <span className="text-sm font-medium">{tCart('totalPayment')}</span>
              <div className="text-right">
                <span className="text-xl font-bold text-red-500">
                  {formatCurrency(selectedSubtotal, 'VND', 'vi-VN')}
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  ({tCart('vatIncluded')})
                </p>
              </div>
            </div>

            {/* Checkout Button */}
            <Button
              className="w-full bg-red-500 hover:bg-red-600 text-white"
              size="lg"
              onClick={handleCheckout}
              disabled={selectedItems.length === 0 || hasOutOfStock || isCheckingOut}
            >
              {isCheckingOut ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                  {tCart('validatingStock')}
                </>
              ) : (
                tCart('buyCount', { count: selectedItems.length })
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
