'use client';

/**
 * Offline Detection and UI Utilities
 *
 * Provides:
 * - Network status detection
 * - Offline-aware fetch wrapper
 * - React hooks for offline state
 */

import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';

/**
 * Custom error for offline scenarios
 */
export class OfflineError extends Error {
  constructor(message = 'Không có kết nối mạng') {
    super(message);
    this.name = 'OfflineError';
  }
}

/**
 * Check if the browser is online
 */
export function isOnline(): boolean {
  if (typeof navigator === 'undefined') {
    return true; // Assume online during SSR
  }
  return navigator.onLine;
}

/**
 * Network status store for useSyncExternalStore
 */
const networkStatusStore = {
  subscribe(callback: () => void): () => void {
    if (typeof window === 'undefined') {
      return () => {};
    }

    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);

    return () => {
      window.removeEventListener('online', callback);
      window.removeEventListener('offline', callback);
    };
  },

  getSnapshot(): boolean {
    return isOnline();
  },

  getServerSnapshot(): boolean {
    return true; // Assume online during SSR
  },
};

/**
 * React hook to track online/offline status
 *
 * @returns Current online status
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const isOnline = useOnlineStatus();
 *
 *   if (!isOnline) {
 *     return <OfflineBanner />;
 *   }
 *
 *   return <MainContent />;
 * }
 * ```
 */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    networkStatusStore.subscribe,
    networkStatusStore.getSnapshot,
    networkStatusStore.getServerSnapshot
  );
}

/**
 * React hook with more detailed network information
 */
export interface NetworkStatus {
  isOnline: boolean;
  isSlowConnection: boolean;
  connectionType: string | undefined;
  effectiveType: string | undefined;
  downlink: number | undefined;
  rtt: number | undefined;
}

export function useNetworkStatus(): NetworkStatus {
  const isOnline = useOnlineStatus();
  const [networkInfo, setNetworkInfo] = useState<Omit<NetworkStatus, 'isOnline'>>({
    isSlowConnection: false,
    connectionType: undefined,
    effectiveType: undefined,
    downlink: undefined,
    rtt: undefined,
  });

  useEffect(() => {
    if (typeof navigator === 'undefined') return;

    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;

    if (!connection) return;

    const updateNetworkInfo = () => {
      const effectiveType = connection.effectiveType;
      const isSlowConnection = effectiveType === 'slow-2g' || effectiveType === '2g';

      setNetworkInfo({
        isSlowConnection,
        connectionType: connection.type,
        effectiveType,
        downlink: connection.downlink,
        rtt: connection.rtt,
      });
    };

    updateNetworkInfo();
    connection.addEventListener('change', updateNetworkInfo);

    return () => {
      connection.removeEventListener('change', updateNetworkInfo);
    };
  }, []);

  return { isOnline, ...networkInfo };
}

// Network Information API types
interface NetworkInformation extends EventTarget {
  type?: string;
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g';
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

/**
 * Fetch wrapper that checks offline status before making request
 */
export async function offlineAwareFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  if (!isOnline()) {
    throw new OfflineError();
  }

  try {
    return await fetch(input, init);
  } catch (error) {
    // Check if it's a network error that might indicate offline status
    if (error instanceof TypeError && error.message.includes('fetch')) {
      if (!isOnline()) {
        throw new OfflineError();
      }
    }
    throw error;
  }
}

/**
 * Hook to manage offline-aware operations with retry queue
 */
export interface QueuedOperation {
  id: string;
  operation: () => Promise<unknown>;
  timestamp: number;
  retries: number;
}

export function useOfflineQueue() {
  const [queue, setQueue] = useState<QueuedOperation[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const isOnline = useOnlineStatus();

  const addToQueue = useCallback((operation: () => Promise<unknown>) => {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setQueue((prev) => [
      ...prev,
      { id, operation, timestamp: Date.now(), retries: 0 },
    ]);
    return id;
  }, []);

  const removeFromQueue = useCallback((id: string) => {
    setQueue((prev) => prev.filter((op) => op.id !== id));
  }, []);

  const processQueue = useCallback(async () => {
    if (!isOnline || isProcessing || queue.length === 0) return;

    setIsProcessing(true);

    for (const item of queue) {
      try {
        await item.operation();
        removeFromQueue(item.id);
      } catch (error) {
        // Update retry count
        setQueue((prev) =>
          prev.map((op) =>
            op.id === item.id ? { ...op, retries: op.retries + 1 } : op
          )
        );

        // Remove if too many retries
        if (item.retries >= 3) {
          removeFromQueue(item.id);
        }
      }
    }

    setIsProcessing(false);
  }, [isOnline, isProcessing, queue, removeFromQueue]);

  // Process queue when coming back online
  useEffect(() => {
    if (isOnline && queue.length > 0) {
      processQueue();
    }
  }, [isOnline, queue.length, processQueue]);

  return {
    queue,
    queueLength: queue.length,
    isProcessing,
    addToQueue,
    removeFromQueue,
    processQueue,
  };
}
