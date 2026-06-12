'use client';

import { StateStorage, StorageValue } from 'zustand/middleware';

/**
 * Storage version for migrations
 */
export const CART_STORAGE_VERSION = 2;

/**
 * Migration function type
 */
type MigrationFn<T> = (persistedState: unknown, version: number) => T;

/**
 * Cart state migrations
 * Each key is the version number to migrate FROM
 */
export const cartMigrations: Record<number, MigrationFn<unknown>> = {
  // Version 0 -> 1: Initial structure, no changes needed
  0: (state) => state,

  // Version 1 -> 2: Added updatedAt timestamp validation
  1: (state) => {
    const typedState = state as { cart?: { updatedAt?: string } };
    if (typedState?.cart && !typedState.cart.updatedAt) {
      typedState.cart.updatedAt = new Date().toISOString();
    }
    return typedState;
  },
};

/**
 * Run migrations on persisted state
 */
export function migrateCartState<T>(persistedState: unknown, fromVersion: number, toVersion: number): T {
  let currentState = persistedState;
  let currentVersion = fromVersion;

  while (currentVersion < toVersion) {
    const migration = cartMigrations[currentVersion];
    if (migration) {
      console.log(`[Cart] Migrating from version ${currentVersion} to ${currentVersion + 1}`);
      currentState = migration(currentState, currentVersion);
    }
    currentVersion++;
  }

  return currentState as T;
}

/**
 * Enhanced storage with error handling and logging
 */
export function createEnhancedStorage(storage: Storage): StateStorage {
  return {
    getItem: (name: string): string | null => {
      try {
        const value = storage.getItem(name);
        if (!value) return null;

        // Parse and validate the stored data
        const parsed = JSON.parse(value) as StorageValue<unknown>;

        // Check if data has expired (7 days)
        if (parsed.state && typeof parsed.state === 'object') {
          const state = parsed.state as { cart?: { updatedAt?: string } };
          if (state.cart?.updatedAt) {
            const updatedAt = new Date(state.cart.updatedAt).getTime();
            const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
            if (updatedAt < sevenDaysAgo) {
              console.log('[Cart] Stored cart expired, clearing');
              storage.removeItem(name);
              return null;
            }
          }
        }

        return value;
      } catch (error) {
        console.error('[Storage] Error reading from storage:', error);
        // Clear corrupted data
        try {
          storage.removeItem(name);
        } catch {
          // Ignore cleanup errors
        }
        return null;
      }
    },
    setItem: (name: string, value: string): void => {
      try {
        storage.setItem(name, value);
      } catch (error) {
        // Handle quota exceeded errors
        if (error instanceof Error) {
          if (error.name === 'QuotaExceededError') {
            console.error('[Storage] Storage quota exceeded, clearing old data');
            // Try to clear old items
            clearOldStorageItems(storage, name);
            // Retry once
            try {
              storage.setItem(name, value);
            } catch {
              console.error('[Storage] Failed to save after cleanup');
            }
          } else {
            console.error('[Storage] Error writing to storage:', error);
          }
        }
      }
    },
    removeItem: (name: string): void => {
      try {
        storage.removeItem(name);
      } catch (error) {
        console.error('[Storage] Error removing from storage:', error);
      }
    },
  };
}

/**
 * Clear old storage items to free space
 */
function clearOldStorageItems(storage: Storage, exclude: string): void {
  const keysToCheck = ['cart-storage', 'auth-storage', 'app-storage'];
  const currentTime = Date.now();
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

  for (const key of keysToCheck) {
    if (key === exclude) continue;

    try {
      const value = storage.getItem(key);
      if (!value) continue;

      const parsed = JSON.parse(value);
      const timestamp = parsed?.state?.updatedAt || parsed?.timestamp;

      if (timestamp) {
        const age = currentTime - new Date(timestamp).getTime();
        if (age > maxAge) {
          console.log(`[Storage] Removing expired item: ${key}`);
          storage.removeItem(key);
        }
      }
    } catch {
      // If we can't parse it, it might be corrupted - remove it
      storage.removeItem(key);
    }
  }
}

/**
 * Storage availability check
 */
export function isStorageAvailable(type: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const storage = window[type];
    const testKey = '__storage_test__';
    storage.setItem(testKey, testKey);
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get available storage with fallback
 */
export function getAvailableStorage(): Storage | null {
  if (typeof window === 'undefined') return null;

  if (isStorageAvailable('localStorage')) {
    return window.localStorage;
  }

  if (isStorageAvailable('sessionStorage')) {
    console.warn('[Storage] localStorage unavailable, falling back to sessionStorage');
    return window.sessionStorage;
  }

  console.warn('[Storage] No storage available');
  return null;
}

/**
 * Create storage with SSR safety
 */
export function createSafeStorage(): StateStorage {
  return {
    getItem: (name: string): string | null => {
      if (typeof window === 'undefined') return null;
      const storage = getAvailableStorage();
      if (!storage) return null;
      return createEnhancedStorage(storage).getItem(name);
    },
    setItem: (name: string, value: string): void => {
      if (typeof window === 'undefined') return;
      const storage = getAvailableStorage();
      if (!storage) return;
      createEnhancedStorage(storage).setItem(name, value);
    },
    removeItem: (name: string): void => {
      if (typeof window === 'undefined') return;
      const storage = getAvailableStorage();
      if (!storage) return;
      createEnhancedStorage(storage).removeItem(name);
    },
  };
}
