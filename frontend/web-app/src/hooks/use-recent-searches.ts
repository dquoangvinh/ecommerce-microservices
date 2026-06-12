'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'recent-searches';
const MAX_RECENT = 10;

function readFromStorage(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function writeToStorage(items: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota / private mode errors
  }
}

/**
 * Recent searches stored in localStorage. LRU semantics: adding an existing
 * query moves it to the front; the list is capped at {@link MAX_RECENT}.
 *
 * <p>This is the industry standard for guest users (Amazon, Tiki, Shopee).
 * Server-side persistence is intentionally not used — privacy + speed.</p>
 */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);

  // Hydrate from localStorage on mount (client-only to avoid SSR mismatch)
  useEffect(() => {
    setRecent(readFromStorage());
  }, []);

  const add = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecent((prev) => {
      const deduped = prev.filter(
        (item) => item.toLowerCase() !== trimmed.toLowerCase(),
      );
      const next = [trimmed, ...deduped].slice(0, MAX_RECENT);
      writeToStorage(next);
      return next;
    });
  }, []);

  const remove = useCallback((query: string) => {
    setRecent((prev) => {
      const next = prev.filter((item) => item !== query);
      writeToStorage(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    writeToStorage([]);
    setRecent([]);
  }, []);

  return { recent, add, remove, clear };
}
