'use client';

import { useCallback, useState, useRef, useEffect } from 'react';

/**
 * Payment SDK types for Vietnam e-commerce
 */
export type PaymentSDKType = 'momo' | 'zalopay' | 'vnpay';

export interface PaymentSDK {
  type: PaymentSDKType;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  cleanup: () => void;
}

export interface PaymentSDKConfig {
  momo?: {
    partnerId: string;
    environment?: 'sandbox' | 'production';
  };
  zalopay?: {
    appId: string;
    environment?: 'sandbox' | 'production';
  };
  vnpay?: {
    merchantId: string;
    environment?: 'sandbox' | 'production';
  };
}

/**
 * SDK loading state tracker
 */
const sdkLoadingState: Record<PaymentSDKType, {
  loaded: boolean;
  loading: boolean;
  promise: Promise<void> | null;
}> = {
  momo: { loaded: false, loading: false, promise: null },
  zalopay: { loaded: false, loading: false, promise: null },
  vnpay: { loaded: false, loading: false, promise: null },
};

/**
 * Dynamic import for MoMo SDK
 * Loads the MoMo payment SDK only when needed
 */
export async function loadMoMoSDK(): Promise<void> {
  if (sdkLoadingState.momo.loaded) return;
  if (sdkLoadingState.momo.promise) return sdkLoadingState.momo.promise;

  sdkLoadingState.momo.loading = true;

  sdkLoadingState.momo.promise = new Promise<void>((resolve, reject) => {
    // Check if already loaded
    if (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).MoMo) {
      sdkLoadingState.momo.loaded = true;
      sdkLoadingState.momo.loading = false;
      resolve();
      return;
    }

    // Create script element for MoMo SDK
    const script = document.createElement('script');
    script.src = 'https://payment.momo.vn/v2/gateway/js/momo-sdk.min.js';
    script.async = true;
    script.id = 'momo-sdk-script';

    script.onload = () => {
      sdkLoadingState.momo.loaded = true;
      sdkLoadingState.momo.loading = false;
      resolve();
    };

    script.onerror = () => {
      sdkLoadingState.momo.loading = false;
      sdkLoadingState.momo.promise = null;
      reject(new Error('Khong the tai MoMo SDK'));
    };

    document.head.appendChild(script);
  });

  return sdkLoadingState.momo.promise;
}

/**
 * Dynamic import for ZaloPay SDK
 * Loads the ZaloPay payment SDK only when needed
 */
export async function loadZaloPaySDK(): Promise<void> {
  if (sdkLoadingState.zalopay.loaded) return;
  if (sdkLoadingState.zalopay.promise) return sdkLoadingState.zalopay.promise;

  sdkLoadingState.zalopay.loading = true;

  sdkLoadingState.zalopay.promise = new Promise<void>((resolve, reject) => {
    // Check if already loaded
    if (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).ZaloPay) {
      sdkLoadingState.zalopay.loaded = true;
      sdkLoadingState.zalopay.loading = false;
      resolve();
      return;
    }

    // Create script element for ZaloPay SDK
    const script = document.createElement('script');
    script.src = 'https://script.zalopay.vn/v2/sdk/zalopay-sdk.min.js';
    script.async = true;
    script.id = 'zalopay-sdk-script';

    script.onload = () => {
      sdkLoadingState.zalopay.loaded = true;
      sdkLoadingState.zalopay.loading = false;
      resolve();
    };

    script.onerror = () => {
      sdkLoadingState.zalopay.loading = false;
      sdkLoadingState.zalopay.promise = null;
      reject(new Error('Khong the tai ZaloPay SDK'));
    };

    document.head.appendChild(script);
  });

  return sdkLoadingState.zalopay.promise;
}

/**
 * Dynamic import for VNPay SDK
 * Loads the VNPay payment SDK only when needed
 */
export async function loadVNPaySDK(): Promise<void> {
  if (sdkLoadingState.vnpay.loaded) return;
  if (sdkLoadingState.vnpay.promise) return sdkLoadingState.vnpay.promise;

  sdkLoadingState.vnpay.loading = true;

  sdkLoadingState.vnpay.promise = new Promise<void>((resolve, reject) => {
    // Check if already loaded
    if (typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).VNPay) {
      sdkLoadingState.vnpay.loaded = true;
      sdkLoadingState.vnpay.loading = false;
      resolve();
      return;
    }

    // Create script element for VNPay SDK
    const script = document.createElement('script');
    script.src = 'https://sandbox.vnpayment.vn/paymentv2/js/vnpay-sdk.min.js';
    script.async = true;
    script.id = 'vnpay-sdk-script';

    script.onload = () => {
      sdkLoadingState.vnpay.loaded = true;
      sdkLoadingState.vnpay.loading = false;
      resolve();
    };

    script.onerror = () => {
      sdkLoadingState.vnpay.loading = false;
      sdkLoadingState.vnpay.promise = null;
      reject(new Error('Khong the tai VNPay SDK'));
    };

    document.head.appendChild(script);
  });

  return sdkLoadingState.vnpay.promise;
}

/**
 * SDK loader map for easy access
 */
const sdkLoaders: Record<PaymentSDKType, () => Promise<void>> = {
  momo: loadMoMoSDK,
  zalopay: loadZaloPaySDK,
  vnpay: loadVNPaySDK,
};

/**
 * Load a specific payment SDK
 */
export async function loadPaymentSDK(type: PaymentSDKType): Promise<void> {
  const loader = sdkLoaders[type];
  if (!loader) {
    throw new Error(`Unknown payment SDK type: ${type}`);
  }
  return loader();
}

/**
 * Check if a payment SDK is loaded
 */
export function isPaymentSDKLoaded(type: PaymentSDKType): boolean {
  return sdkLoadingState[type].loaded;
}

/**
 * Check if a payment SDK is currently loading
 */
export function isPaymentSDKLoading(type: PaymentSDKType): boolean {
  return sdkLoadingState[type].loading;
}

/**
 * Preload payment SDK on hover/focus
 * Use this for payment option buttons to start loading early
 */
export function preloadPaymentSDK(type: PaymentSDKType): void {
  // Don't await - just trigger the load
  loadPaymentSDK(type).catch(() => {
    // Silently fail on preload - actual error will be shown on selection
  });
}

/**
 * Cleanup a specific SDK (remove script tag)
 */
export function cleanupPaymentSDK(type: PaymentSDKType): void {
  const scriptId = `${type}-sdk-script`;
  const script = document.getElementById(scriptId);
  if (script) {
    script.remove();
  }
  sdkLoadingState[type].loaded = false;
  sdkLoadingState[type].loading = false;
  sdkLoadingState[type].promise = null;
}

/**
 * Cleanup all payment SDKs
 */
export function cleanupAllPaymentSDKs(): void {
  (Object.keys(sdkLoadingState) as PaymentSDKType[]).forEach(cleanupPaymentSDK);
}

/**
 * Hook to manage payment SDK loading state
 * Provides loading skeleton support and error handling
 */
export function usePaymentSDK(type: PaymentSDKType | null) {
  const [isLoading, setIsLoading] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  // Load SDK when type changes
  const loadSDK = useCallback(async () => {
    if (!type) {
      setIsLoaded(false);
      setError(null);
      return;
    }

    // Check if already loaded
    if (sdkLoadingState[type].loaded) {
      setIsLoaded(true);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await loadPaymentSDK(type);
      if (mountedRef.current) {
        setIsLoaded(true);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Khong the tai SDK thanh toan');
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [type]);

  // Auto-load when type is set
  useEffect(() => {
    mountedRef.current = true;
    if (type) {
      loadSDK();
    }
    return () => {
      mountedRef.current = false;
    };
  }, [type, loadSDK]);

  // Preload handler for hover/focus
  const handlePreload = useCallback(() => {
    if (type && !sdkLoadingState[type].loaded && !sdkLoadingState[type].loading) {
      preloadPaymentSDK(type);
    }
  }, [type]);

  return {
    isLoading,
    isLoaded,
    error,
    loadSDK,
    preload: handlePreload,
  };
}

/**
 * Hook to manage multiple payment SDK preloading
 * Useful for payment method selection UI
 */
export function usePaymentSDKPreloader() {
  const preloadedRef = useRef<Set<PaymentSDKType>>(new Set());

  const preload = useCallback((type: PaymentSDKType) => {
    if (!preloadedRef.current.has(type)) {
      preloadedRef.current.add(type);
      preloadPaymentSDK(type);
    }
  }, []);

  const preloadOnHover = useCallback((type: PaymentSDKType) => {
    return {
      onMouseEnter: () => preload(type),
      onFocus: () => preload(type),
    };
  }, [preload]);

  return {
    preload,
    preloadOnHover,
    isLoaded: isPaymentSDKLoaded,
    isLoading: isPaymentSDKLoading,
  };
}

/**
 * Payment SDK loading skeleton component props
 */
export interface PaymentSDKSkeletonProps {
  className?: string;
}

/**
 * Get payment method display name (Vietnamese without diacritics)
 */
export function getPaymentMethodName(type: PaymentSDKType): string {
  const names: Record<PaymentSDKType, string> = {
    momo: 'Vi MoMo',
    zalopay: 'ZaloPay',
    vnpay: 'VNPay',
  };
  return names[type];
}

/**
 * Get payment method logo URL
 */
export function getPaymentMethodLogo(type: PaymentSDKType): string {
  const logos: Record<PaymentSDKType, string> = {
    momo: '/images/payments/momo-logo.png',
    zalopay: '/images/payments/zalopay-logo.png',
    vnpay: '/images/payments/vnpay-logo.png',
  };
  return logos[type];
}
