'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { getShimmerDataURL } from '@/components/ui/optimized-image';
import {
  PolicyLinks,
  MoneyBackGuarantee,
  CustomerSupport,
  AddressSelector,
} from '@/components/checkout';
import {
  PaymentMethodSelector,
  type PaymentMethodId,
} from '@/components/payment';
import { useCart } from '@/hooks/use-cart';
import { CartRecommendations } from '@/components/recommendations';
import type { UserAddress } from '@/types';
import { ordersApi, type CreateOrderRequest } from '@/lib/api/orders';
import { paymentsApi, type InitializePaymentRequest } from '@/lib/api/payments';
import {
  checkoutSchema,
  type CheckoutInput,
} from '@/lib/validations';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { cn, formatCurrency } from '@/lib/utils';

/**
 * Map UI payment method IDs to backend payment method types.
 *
 * Active: COD, VNPAY, MOMO, BANK_TRANSFER
 * Coming soon (disabled in UI): ZALOPAY, INSTALLMENT
 */
const paymentMethodToBackend: Record<PaymentMethodId, 'VNPAY' | 'MOMO' | 'BANK_TRANSFER' | 'COD'> = {
  COD: 'COD',
  VNPAY: 'VNPAY',
  MOMO: 'MOMO',
  ZALOPAY: 'VNPAY',        // Future: own gateway
  BANK_TRANSFER: 'BANK_TRANSFER',
  INSTALLMENT: 'VNPAY',    // Future: BNPL gateway
};

export default function CheckoutPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  // i18n translations
  const t = useTranslations('checkout');
  const tAddress = useTranslations('address');
  const tPayment = useTranslations('payment');
  const tProduct = useTranslations('product');
  const { items, totalAmount, isEmpty, clearCart, isLoading: isCartLoading } = useCart();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethodId>('COD');
  const [error, setError] = useState<string | null>(null);

  // Order orphan recovery: save created orderId for payment retry
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);

  // Flag: prevent isEmpty useEffect from redirecting to /cart during checkout submit
  const isSubmittingRef = useRef(false);

  // Phase 3.2: Address Book - Selected saved address
  const [selectedSavedAddress, setSelectedSavedAddress] = useState<UserAddress | null>(null);

  // Determine if user is authenticated
  const isAuthenticated = status === 'authenticated' && !!session?.user;

  // Redirect unauthenticated users to login
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/api/signin?callbackUrl=/checkout');
    }
  }, [status, router]);

  // Redirect to cart if empty (after cart data is loaded)
  // Skip redirect when checkout is submitting (clearCart makes isEmpty=true before router.push)
  useEffect(() => {
    if (!isCartLoading && isEmpty && !isSubmittingRef.current) {
      router.replace('/cart');
    }
  }, [isCartLoading, isEmpty, router]);

  const form = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      shippingAddress: {
        fullName: '',
        phone: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'Vietnam',
      },
      paymentMethod: 'COD',
      notes: '',
    },
  });

  // Warn before leaving with unsaved form changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (form.formState.isDirty && !isSubmittingRef.current) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [form.formState.isDirty]);

  // Phase 3.2: Handle saved address selection
  const handleSavedAddressSelect = useCallback(
    (address: UserAddress) => {
      setSelectedSavedAddress(address);
      // Populate form with selected address data
      form.setValue('shippingAddress.fullName', address.recipientName, { shouldValidate: true });
      form.setValue('shippingAddress.phone', address.phone || '', { shouldValidate: true });
      form.setValue('shippingAddress.addressLine1', address.streetAddress, { shouldValidate: true });
      form.setValue('shippingAddress.addressLine2', '', { shouldValidate: true });
      form.setValue('shippingAddress.city', address.city, { shouldValidate: true });
      form.setValue('shippingAddress.state', address.state || '', { shouldValidate: true });
      form.setValue('shippingAddress.postalCode', address.postalCode || '', { shouldValidate: true });
      form.setValue('shippingAddress.country', address.country || 'Vietnam', { shouldValidate: true });
    },
    [form]
  );

  // Calculate values (must be before early returns)
  const subtotal = totalAmount;

  // Show loading skeleton while checking auth
  if (status === 'loading') {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-8 w-48" />
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <Skeleton className="h-64" />
              <Skeleton className="h-48" />
            </div>
            <Skeleton className="h-80" />
          </div>
        </div>
      </div>
    );
  }

  // Show loading while cart is loading, return null if empty or not authenticated (redirect handled by useEffects)
  if (isCartLoading || isEmpty || !isAuthenticated) {
    return null;
  }

  // Calculate totals
  const tax = subtotal * 0.08;
  const total = subtotal + tax;

  // Use VND currency format for Vietnamese e-commerce
  const formatPrice = (price: number) => formatCurrency(price, 'VND', 'vi-VN');

  /**
   * Initialize payment for a given order.
   * Separated from onSubmit to allow retrying payment without re-creating order.
   */
  const initializePayment = async (
    orderId: string,
    orderTotal: number,
    paymentMethod: string,
  ): Promise<boolean> => {
    // Amount validation — must be > 0
    if (!orderTotal || orderTotal <= 0) {
      setError(t('invalidOrderTotal'));
      toast.error(t('invalidOrderTotal'));
      return false;
    }

    const paymentRequest: InitializePaymentRequest = {
      orderId,
      userId: session!.user!.id,
      amount: orderTotal,
      currency: 'VND',
      method: paymentMethod as 'VNPAY' | 'MOMO' | 'BANK_TRANSFER',
      returnUrl: `${window.location.origin}/payment/${paymentMethod.toLowerCase()}/callback`,
    };

    const paymentResponse = await paymentsApi.initialize(paymentRequest, session!.accessToken!);

    if (!paymentResponse.success) {
      throw new Error(paymentResponse.errorMessage || t('paymentInitError'));
    }

    await clearCart();

    // Bank Transfer: redirect to instructions page (fetch details via API)
    if (paymentMethod === 'BANK_TRANSFER') {
      toast.success(t('redirectingToPayment'));
      router.push(`/payment/bank-transfer/callback?orderId=${orderId}`);
      return true;
    }

    // VNPay/MoMo: redirect via intermediate /orders/[id]/pending page so that
    // the user's back button from the payment gateway lands on the pending
    // page (and can poll order status), not back on /checkout. This matches
    // the PRG pattern used by Tiki/Shopee/JD/Coupang and is mandated by
    // VNPay's spec (vnp_ReturnUrl must be a dedicated endpoint, not /checkout).
    if (paymentResponse.paymentUrl) {
      toast.success(t('redirectingToPayment'));
      const vnpParam = encodeURIComponent(paymentResponse.paymentUrl);
      // router.replace evicts /checkout from history so back-from-gateway
      // returns to /pending, not to the checkout form (which would re-render
      // slowly and risk duplicate submission).
      router.replace(`/orders/${orderId}/pending?vnpay=${vnpParam}`);
      return true;
    }

    throw new Error(paymentResponse.errorMessage || t('paymentInitError'));
  };

  const onSubmit = async (data: CheckoutInput) => {
    // Require valid session (token + no refresh error)
    if (!session?.accessToken || !session?.user?.email || !session?.user?.id || session?.error) {
      setError(t('sessionExpired'));
      return;
    }

    setIsLoading(true);
    setError(null);
    isSubmittingRef.current = true;

    try {
      // ─── Step 1: Create order (skip if already created — retry scenario) ───
      let orderId = createdOrderId;
      let orderNumber = createdOrderNumber;
      let orderTotal = 0;

      if (!orderId) {
        // Build order request matching backend structure
        const orderRequest: CreateOrderRequest = {
          userEmail: session.user.email,
          items: items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          shippingAddress: {
            fullName: data.shippingAddress.fullName,
            phone: data.shippingAddress.phone,
            addressLine1: data.shippingAddress.addressLine1,
            addressLine2: data.shippingAddress.addressLine2 || undefined,
            city: data.shippingAddress.city,
            state: data.shippingAddress.state || undefined,
            postalCode: data.shippingAddress.postalCode,
            country: data.shippingAddress.country,
          },
          paymentMethod: data.paymentMethod,
          notes: data.notes || undefined,
        };

        try {
          const orderResponse = await ordersApi.create(orderRequest, session.accessToken);
          if (!orderResponse.data) throw new Error(t('orderCreateError'));
          const order = orderResponse.data;

          orderId = order.id;
          orderNumber = order.orderNumber;
          orderTotal = order.total;

          // Save for retry — prevents order orphan on payment failure
          setCreatedOrderId(orderId);
          setCreatedOrderNumber(orderNumber);
        } catch (orderErr) {
          console.error('Order creation failed:', orderErr);
          const msg = orderErr instanceof Error ? orderErr.message : t('orderCreateError');
          setError(msg);
          toast.error(t('errorTitle'), { description: msg });
          return; // Don't proceed to payment
        }
      } else {
        // Retry: use saved order, recalculate total from cart
        orderTotal = total;
      }

      // ─── Step 2: Initialize payment (VNPay/MoMo/Bank Transfer) ───
      if (!orderId) return; // TypeScript guard — should never reach here
      if (data.paymentMethod === 'VNPAY' || data.paymentMethod === 'MOMO' || data.paymentMethod === 'BANK_TRANSFER') {
        try {
          const success = await initializePayment(
            orderId,
            orderTotal,
            data.paymentMethod,
          );
          if (success) return; // Redirecting to payment gateway
        } catch (paymentErr) {
          console.error('Payment initialization failed:', paymentErr);
          const msg = paymentErr instanceof Error ? paymentErr.message : t('paymentInitError');
          setError(msg);
          toast.error(t('errorTitle'), { description: msg });
          // Don't clear createdOrderId — allow retry
          return;
        }
      }

      // ─── Step 3: COD — redirect to confirmation ───
      await clearCart({ silent: true });
      setCreatedOrderId(null);
      setCreatedOrderNumber(null);
      toast.success(t('orderSuccess'));

      const confirmParams = new URLSearchParams();
      confirmParams.set('orderId', orderId);
      if (orderNumber) confirmParams.set('orderNumber', orderNumber);
      router.push(`/checkout/confirmation?${confirmParams.toString()}`);
    } catch (err) {
      console.error('Checkout failed:', err);
      const errorMessage = err instanceof Error ? err.message : t('orderFailed');
      setError(errorMessage);
      toast.error(t('errorTitle'), { description: errorMessage });
    } finally {
      setIsLoading(false);
      // Reset ref AFTER navigation — small delay so useEffect doesn't fire mid-transition
      setTimeout(() => { isSubmittingRef.current = false; }, 1000);
    }
  };

  // Main checkout form
  return (
    <div className="max-w-[1240px] mx-auto px-6 py-8" data-testid="checkout-page">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
      </div>

      {/* Error Alert — with retry button when order created but payment failed */}
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t('errorTitle')}</AlertTitle>
          <AlertDescription>
            <p>{error}</p>
            {createdOrderId && (selectedPayment === 'VNPAY' || selectedPayment === 'MOMO' || selectedPayment === 'BANK_TRANSFER') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => form.handleSubmit(onSubmit)()}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="mr-2 h-3 w-3 animate-spin" aria-hidden="true" />
                ) : null}
                {t('paymentRetry')}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <fieldset disabled={isLoading} className="disabled:opacity-60 disabled:pointer-events-none">
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex flex-col lg:flex-row gap-5">
            {/* Main Form */}
            <div className="flex-1 min-w-0 space-y-6">
              {/* Shipping Address */}
              <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
                <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
                  <h2 className="leading-none font-semibold">{tAddress('shippingTitle')}</h2>
                  <div className="text-muted-foreground text-sm">
                    {tAddress('shippingSubtitle')}
                  </div>
                </div>
                <div className="px-6 space-y-4">
                  {/* Address Selector — saved addresses + add new (Shopee/Tiki pattern) */}
                  <AddressSelector
                    onSelect={handleSavedAddressSelect}
                    selectedAddressId={selectedSavedAddress?.id}
                    addressType="SHIPPING"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div className="bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm">
                <div className="px-6">
                  <h2 className="leading-none font-semibold">{tPayment('title')}</h2>
                </div>
                <div className="px-6">
                  <PaymentMethodSelector
                    selectedMethod={selectedPayment}
                    onMethodChange={(method) => {
                      setSelectedPayment(method);
                      form.setValue('paymentMethod', paymentMethodToBackend[method]);
                    }}
                  />
                </div>
              </div>

            </div>

            {/* Order Summary */}
            <div className="w-full lg:w-[320px] shrink-0">
              <div className={cn("bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm", "sticky top-20")}>
                <div className="grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6">
                  <h2 className="leading-none font-semibold">{t('orderSummary')}</h2>
                </div>
                <div className="px-6 space-y-4">
                  {/* Items */}
                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {items.map((item) => (
                      <div key={item.productId} className="flex gap-3">
                        <div className="relative h-16 w-16 overflow-hidden rounded-md bg-muted">
                          <Image
                            src={item.productImage || '/images/placeholder.svg'}
                            alt={item.productName}
                            fill
                            className="object-cover"
                            sizes="64px"
                            placeholder="blur"
                            blurDataURL={getShimmerDataURL(64, 64)}
                            loading="lazy"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium line-clamp-1">
                            {item.productName}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {tProduct('qty', { quantity: item.quantity })}
                          </p>
                        </div>
                        <p className="text-sm font-medium">
                          {formatPrice(item.price * item.quantity)}
                        </p>
                      </div>
                    ))}
                  </div>

                  <hr className="border-border" />

                  {/* Totals */}
                  <div className="space-y-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t('subtotal')}</span>
                      <span>{formatPrice(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t('tax')}</span>
                      <span>{formatPrice(tax)}</span>
                    </div>
                  </div>

                  <hr className="border-border" />

                  <div className="flex justify-between text-lg font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    <span>{t('total')}</span>
                    <span>{formatPrice(total)}</span>
                  </div>

                  {!selectedSavedAddress && (
                    <p className="text-sm text-destructive text-center">{tAddress('pleaseSelectAddress')}</p>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={isLoading || !selectedSavedAddress}
                    data-testid="place-order-button"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        {t('processing')}
                      </>
                    ) : createdOrderId
                      ? t('paymentRetry')
                      : selectedPayment === 'VNPAY'
                        ? t('continueToVnpay')
                        : selectedPayment === 'MOMO'
                          ? t('continueToMomo')
                          : t('placeOrder')}
                  </Button>

                  <p className="text-xs text-center text-muted-foreground">
                    {t('termsAgreement')}{' '}
                    <Link href="/terms" className="underline hover:text-primary">
                      {t('termsOfService')}
                    </Link>{' '}
                    {t('and')}{' '}
                    <Link href="/privacy" className="underline hover:text-primary">
                      {t('privacyPolicy')}
                    </Link>
                    .
                  </p>

                  {/* Money-back Guarantee */}
                  <MoneyBackGuarantee className="mt-4" />

                  <hr className="border-border my-4" />

                  {/* Policy Links */}
                  <PolicyLinks className="text-center" />

                  <hr className="border-border my-4" />

                  {/* Customer Support */}
                  <CustomerSupport compact={false} />
                </div>
              </div>
            </div>
          </div>
        </form>
        </fieldset>
      </Form>

      {/* Last-minute cross-sell recommendations */}
      <CartRecommendations className="mt-6" />
    </div>
  );
}
