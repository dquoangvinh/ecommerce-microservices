'use client';

import {
  useState,
  useEffect,
  useCallback,
  useSyncExternalStore,
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from 'react';

/**
 * Network quality levels
 */
export type NetworkQuality = 'excellent' | 'good' | 'fair' | 'poor' | 'offline';

/**
 * Queued operation for offline mode
 */
export interface QueuedOperation<T = unknown> {
  id: string;
  operation: () => Promise<T>;
  timestamp: number;
  retries: number;
  maxRetries: number;
  priority: 'high' | 'normal' | 'low';
  description?: string;
  onSuccess?: (result: T) => void;
  onError?: (error: Error) => void;
}

/**
 * Network status information
 */
export interface NetworkStatusInfo {
  /** Whether device is online */
  isOnline: boolean;
  /** Whether connection is slow */
  isSlowConnection: boolean;
  /** Network quality assessment */
  quality: NetworkQuality;
  /** Connection type (wifi, cellular, etc.) */
  connectionType?: string;
  /** Effective connection type (4g, 3g, 2g, slow-2g) */
  effectiveType?: '4g' | '3g' | '2g' | 'slow-2g';
  /** Downlink speed in Mbps */
  downlink?: number;
  /** Round-trip time in ms */
  rtt?: number;
  /** Whether data saver is enabled */
  saveData?: boolean;
  /** Timestamp of last status change */
  lastChanged: number;
}

// Network Information API types
interface NetworkInformation extends EventTarget {
  type?: string;
  effectiveType?: '4g' | '3g' | '2g' | 'slow-2g';
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

/**
 * Network status store for useSyncExternalStore
 */
let networkStatus: NetworkStatusInfo = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSlowConnection: false,
  quality: 'good',
  lastChanged: Date.now(),
};

const listeners = new Set<() => void>();

function updateNetworkStatus(updates: Partial<NetworkStatusInfo>) {
  networkStatus = { ...networkStatus, ...updates, lastChanged: Date.now() };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): NetworkStatusInfo {
  return networkStatus;
}

function getServerSnapshot(): NetworkStatusInfo {
  return {
    isOnline: true,
    isSlowConnection: false,
    quality: 'good',
    lastChanged: Date.now(),
  };
}

// Initialize network listeners
if (typeof window !== 'undefined') {
  const updateFromNavigator = () => {
    const isOnline = navigator.onLine;
    const connection = (navigator as Navigator & { connection?: NetworkInformation })
      .connection;

    let quality: NetworkQuality = isOnline ? 'good' : 'offline';
    let isSlowConnection = false;

    if (connection) {
      const { effectiveType, downlink, rtt } = connection;

      // Determine quality based on effective type and metrics
      if (!isOnline) {
        quality = 'offline';
      } else if (effectiveType === '4g' && (downlink ?? 10) >= 5) {
        quality = 'excellent';
      } else if (effectiveType === '4g' || effectiveType === '3g') {
        quality = 'good';
      } else if (effectiveType === '2g') {
        quality = 'fair';
        isSlowConnection = true;
      } else if (effectiveType === 'slow-2g') {
        quality = 'poor';
        isSlowConnection = true;
      }

      // Additional check based on RTT
      if (rtt && rtt > 500) {
        isSlowConnection = true;
        if (quality === 'excellent' || quality === 'good') {
          quality = 'fair';
        }
      }

      updateNetworkStatus({
        isOnline,
        isSlowConnection,
        quality,
        connectionType: connection.type,
        effectiveType: connection.effectiveType,
        downlink: connection.downlink,
        rtt: connection.rtt,
        saveData: connection.saveData,
      });
    } else {
      updateNetworkStatus({
        isOnline,
        isSlowConnection,
        quality,
      });
    }
  };

  window.addEventListener('online', updateFromNavigator);
  window.addEventListener('offline', updateFromNavigator);

  const connection = (navigator as Navigator & { connection?: NetworkInformation })
    .connection;
  if (connection) {
    connection.addEventListener('change', updateFromNavigator);
  }

  // Initial update
  updateFromNavigator();
}

/**
 * Hook for network status monitoring
 *
 * @example
 * ```tsx
 * function CheckoutPage() {
 *   const { isOnline, quality, isSlowConnection } = useNetworkStatus();
 *
 *   if (!isOnline) {
 *     return <OfflineBanner />;
 *   }
 *
 *   if (isSlowConnection) {
 *     return <SlowConnectionWarning />;
 *   }
 *
 *   return <CheckoutForm />;
 * }
 * ```
 */
export function useNetworkStatus(): NetworkStatusInfo {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Simple hook for online/offline status
 */
export function useOnlineStatus(): boolean {
  const status = useNetworkStatus();
  return status.isOnline;
}

/**
 * Hook for network quality
 */
export function useNetworkQuality(): NetworkQuality {
  const status = useNetworkStatus();
  return status.quality;
}

/**
 * Configuration for offline queue
 */
export interface UseOfflineQueueConfig {
  /** Maximum number of operations in queue */
  maxQueueSize?: number;
  /** Default max retries per operation */
  defaultMaxRetries?: number;
  /** Retry delay in ms */
  retryDelay?: number;
  /** Whether to persist queue to localStorage */
  persist?: boolean;
  /** Storage key for persistence */
  storageKey?: string;
  /** Callback when operation succeeds */
  onOperationSuccess?: (id: string) => void;
  /** Callback when operation fails */
  onOperationError?: (id: string, error: Error) => void;
  /** Callback when queue is processed */
  onQueueProcessed?: () => void;
}

const DEFAULT_QUEUE_CONFIG: Required<Omit<UseOfflineQueueConfig, 'onOperationSuccess' | 'onOperationError' | 'onQueueProcessed'>> = {
  maxQueueSize: 50,
  defaultMaxRetries: 3,
  retryDelay: 1000,
  persist: false,
  storageKey: 'offline_queue',
};

/**
 * Hook for managing offline operation queue
 *
 * @example
 * ```tsx
 * function CheckoutPage() {
 *   const {
 *     addToQueue,
 *     queue,
 *     isProcessing,
 *     processQueue,
 *   } = useOfflineQueue();
 *
 *   const handleSubmit = async (data) => {
 *     if (!isOnline) {
 *       addToQueue(() => submitOrder(data), {
 *         description: 'Submit order',
 *         priority: 'high',
 *       });
 *       return;
 *     }
 *     await submitOrder(data);
 *   };
 * }
 * ```
 */
export function useOfflineQueue<T = unknown>(config: UseOfflineQueueConfig = {}) {
  const mergedConfig = { ...DEFAULT_QUEUE_CONFIG, ...config };
  const [queue, setQueue] = useState<QueuedOperation<T>[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const isOnline = useOnlineStatus();
  const processingRef = useRef(false);

  // Load persisted queue on mount
  useEffect(() => {
    if (mergedConfig.persist && typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem(mergedConfig.storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          // Note: Operations can't be persisted, only metadata
          // This is mainly for tracking purposes
          console.log('Loaded queue metadata:', parsed.length, 'items');
        }
      } catch (error) {
        console.error('Failed to load offline queue:', error);
      }
    }
  }, [mergedConfig.persist, mergedConfig.storageKey]);

  // Persist queue on change
  useEffect(() => {
    if (mergedConfig.persist && typeof localStorage !== 'undefined') {
      try {
        const metadata = queue.map((op) => ({
          id: op.id,
          timestamp: op.timestamp,
          retries: op.retries,
          priority: op.priority,
          description: op.description,
        }));
        localStorage.setItem(mergedConfig.storageKey, JSON.stringify(metadata));
      } catch (error) {
        console.error('Failed to persist offline queue:', error);
      }
    }
  }, [queue, mergedConfig.persist, mergedConfig.storageKey]);

  // Add operation to queue
  const addToQueue = useCallback(
    (
      operation: () => Promise<T>,
      options: Partial<Omit<QueuedOperation<T>, 'id' | 'operation' | 'timestamp' | 'retries'>> = {}
    ): string => {
      const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      setQueue((prev) => {
        // Check queue size limit
        if (prev.length >= mergedConfig.maxQueueSize) {
          // Remove oldest low-priority item
          const lowPriorityIndex = prev.findIndex((op) => op.priority === 'low');
          if (lowPriorityIndex !== -1) {
            prev = [...prev.slice(0, lowPriorityIndex), ...prev.slice(lowPriorityIndex + 1)];
          } else {
            // Remove oldest item
            prev = prev.slice(1);
          }
        }

        const newOp: QueuedOperation<T> = {
          id,
          operation,
          timestamp: Date.now(),
          retries: 0,
          maxRetries: options.maxRetries ?? mergedConfig.defaultMaxRetries,
          priority: options.priority ?? 'normal',
          description: options.description,
          onSuccess: options.onSuccess,
          onError: options.onError,
        };

        // Insert based on priority
        const newQueue = [...prev, newOp];
        return newQueue.sort((a, b) => {
          const priorityOrder = { high: 0, normal: 1, low: 2 };
          return priorityOrder[a.priority] - priorityOrder[b.priority];
        });
      });

      return id;
    },
    [mergedConfig.maxQueueSize, mergedConfig.defaultMaxRetries]
  );

  // Remove operation from queue
  const removeFromQueue = useCallback((id: string) => {
    setQueue((prev) => prev.filter((op) => op.id !== id));
  }, []);

  // Clear entire queue
  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  // Process queue
  const processQueue = useCallback(async () => {
    if (!isOnline || processingRef.current || queue.length === 0) {
      return;
    }

    processingRef.current = true;
    setIsProcessing(true);

    const processItem = async (item: QueuedOperation<T>) => {
      try {
        const result = await item.operation();
        item.onSuccess?.(result);
        config.onOperationSuccess?.(item.id);
        removeFromQueue(item.id);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));

        // Update retry count
        setQueue((prev) =>
          prev.map((op) =>
            op.id === item.id ? { ...op, retries: op.retries + 1 } : op
          )
        );

        // Check if max retries exceeded
        if (item.retries + 1 >= item.maxRetries) {
          item.onError?.(err);
          config.onOperationError?.(item.id, err);
          removeFromQueue(item.id);
        } else {
          // Wait before retry
          await new Promise((resolve) => setTimeout(resolve, mergedConfig.retryDelay));
        }
      }
    };

    // Process items sequentially
    for (const item of [...queue]) {
      if (!isOnline) break;
      await processItem(item);
    }

    processingRef.current = false;
    setIsProcessing(false);
    config.onQueueProcessed?.();
  }, [isOnline, queue, removeFromQueue, config, mergedConfig.retryDelay]);

  // Auto-process queue when back online
  useEffect(() => {
    if (isOnline && queue.length > 0 && !processingRef.current) {
      processQueue();
    }
  }, [isOnline, queue.length, processQueue]);

  // Get queue item by ID
  const getQueueItem = useCallback(
    (id: string): QueuedOperation<T> | undefined => {
      return queue.find((op) => op.id === id);
    },
    [queue]
  );

  return {
    /** Current queue */
    queue,
    /** Number of items in queue */
    queueLength: queue.length,
    /** Whether queue is being processed */
    isProcessing,
    /** Add operation to queue */
    addToQueue,
    /** Remove operation from queue */
    removeFromQueue,
    /** Clear entire queue */
    clearQueue,
    /** Manually trigger queue processing */
    processQueue,
    /** Get specific queue item */
    getQueueItem,
    /** Whether device is online */
    isOnline,
  };
}

/**
 * Network status context for provider pattern
 */
interface NetworkStatusContextValue extends NetworkStatusInfo {
  /** Refresh network status */
  refresh: () => void;
}

const NetworkStatusContext = createContext<NetworkStatusContextValue | null>(null);

/**
 * Network status provider component
 */
export interface NetworkStatusProviderProps {
  children: ReactNode;
  /** Callback when online status changes */
  onStatusChange?: (status: NetworkStatusInfo) => void;
}

export function NetworkStatusProvider({
  children,
  onStatusChange,
}: NetworkStatusProviderProps) {
  const status = useNetworkStatus();
  const prevStatusRef = useRef(status);

  // Track status changes
  useEffect(() => {
    if (
      prevStatusRef.current.isOnline !== status.isOnline ||
      prevStatusRef.current.quality !== status.quality
    ) {
      onStatusChange?.(status);
      prevStatusRef.current = status;
    }
  }, [status, onStatusChange]);

  const refresh = useCallback(() => {
    // Force re-evaluation of network status
    if (typeof window !== 'undefined') {
      const event = new Event('online');
      window.dispatchEvent(event);
    }
  }, []);

  return (
    <NetworkStatusContext.Provider value={{ ...status, refresh }}>
      {children}
    </NetworkStatusContext.Provider>
  );
}

/**
 * Hook to use network status from context
 */
export function useNetworkStatusContext(): NetworkStatusContextValue {
  const context = useContext(NetworkStatusContext);
  if (!context) {
    throw new Error(
      'useNetworkStatusContext must be used within a NetworkStatusProvider'
    );
  }
  return context;
}

/**
 * Get human-readable network quality description
 */
export function getNetworkQualityDescription(quality: NetworkQuality): string {
  const descriptions: Record<NetworkQuality, string> = {
    excellent: 'Ket noi tot',
    good: 'Ket noi on dinh',
    fair: 'Ket noi cham',
    poor: 'Ket noi yeu',
    offline: 'Khong co ket noi',
  };
  return descriptions[quality];
}

export default useNetworkStatus;
