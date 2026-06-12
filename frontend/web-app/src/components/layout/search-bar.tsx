'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowRight, Clock, Flame, Search, X } from 'lucide-react';

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useDebounce } from '@/lib/utils/debounce';
import { formatCurrency } from '@/lib/utils';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import {
  useProductSuggestions,
  useTrackSearch,
  useTrendingSearches,
} from '@/hooks/use-search-bar';
import { getShimmerDataURL } from '@/components/ui/optimized-image';

const DEBOUNCE_MS = 180;
const MIN_QUERY_LENGTH = 2;
const MAX_PRODUCT_SUGGESTIONS = 6;

export function SearchBar() {
  const t = useTranslations('searchBar');
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(query, DEBOUNCE_MS);

  const { recent, add: addRecent, remove: removeRecent, clear: clearRecent } =
    useRecentSearches();
  const { data: trending = [] } = useTrendingSearches(5);
  const { data: products = [], isFetching } = useProductSuggestions(
    debouncedQuery,
    MAX_PRODUCT_SUGGESTIONS,
  );
  const trackSearch = useTrackSearch();

  const trimmed = query.trim();
  const hasQuery = trimmed.length >= MIN_QUERY_LENGTH;

  const goToSearchPage = useCallback(
    (rawQuery: string) => {
      const value = rawQuery.trim();
      if (!value) return;
      addRecent(value);
      trackSearch.mutate(value);
      setOpen(false);
      router.push(`/products?keyword=${encodeURIComponent(value)}`);
    },
    [addRecent, router, trackSearch],
  );

  const goToProduct = useCallback(
    (slug: string, productName: string) => {
      addRecent(productName);
      trackSearch.mutate(productName);
      setOpen(false);
      router.push(`/products/${slug}`);
    },
    [addRecent, router, trackSearch],
  );

  // Submit on Enter when no item is highlighted (cmdk handles highlighted Enter automatically)
  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (trimmed) goToSearchPage(trimmed);
    },
    [trimmed, goToSearchPage],
  );

  // Close dropdown on Escape (cmdk doesn't do this by default since Popover owns open state)
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  const showRecent = !hasQuery && recent.length > 0;
  const showTrending = !hasQuery && trending.length > 0;
  const showProducts = hasQuery && products.length > 0;
  const showEmpty = hasQuery && !isFetching && products.length === 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <form
          onSubmit={handleSubmit}
          role="search"
          aria-label={t('ariaLabel')}
          className="w-full"
        >
          <div className="relative flex w-full border border-border rounded-lg overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary bg-background">
            <div className="flex items-center pl-4">
              <Search
                className="h-5 w-5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <input
              ref={inputRef}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              placeholder={t('placeholder')}
              aria-label={t('ariaLabel')}
              className="flex-1 px-3 py-2.5 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="flex items-center px-2 text-muted-foreground hover:text-foreground"
                aria-label={t('clearButton')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="px-6 py-2.5 text-sm font-medium text-primary border-l border-border hover:bg-primary/5 transition-colors"
            >
              {t('submitButton')}
            </button>
          </div>
        </form>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        sideOffset={4}
        className="p-0 w-[--radix-popover-trigger-width] max-h-[480px] overflow-hidden"
        // Don't steal focus from the input — keeps typing fluid
        onOpenAutoFocus={(e) => e.preventDefault()}
        // Don't auto-close when clicking the input again
        onInteractOutside={(e) => {
          if (inputRef.current && e.target instanceof Node && inputRef.current.contains(e.target)) {
            e.preventDefault();
          }
        }}
      >
        <Command shouldFilter={false} className="bg-popover">
          <span
            className="sr-only"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {hasQuery && !isFetching
              ? t('resultsAvailable', { count: products.length })
              : ''}
          </span>

          <CommandList className="max-h-[460px]">
            {/* Recent searches — only when query is empty */}
            {showRecent && (
              <CommandGroup heading={t('recent')}>
                {recent.slice(0, 6).map((item) => (
                  <CommandItem
                    key={`recent-${item}`}
                    value={`recent-${item}`}
                    onSelect={() => goToSearchPage(item)}
                    className="group"
                  >
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="flex-1 truncate">{item}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeRecent(item);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted"
                      aria-label={t('removeRecent')}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </CommandItem>
                ))}
                <CommandItem
                  value="__clear-recent__"
                  onSelect={() => clearRecent()}
                  className="text-xs text-muted-foreground justify-center"
                >
                  {t('clearRecent')}
                </CommandItem>
              </CommandGroup>
            )}

            {/* Trending — only when query is empty */}
            {showTrending && (
              <CommandGroup heading={t('trending')}>
                {trending.map((item, index) => (
                  <CommandItem
                    key={`trending-${item}`}
                    value={`trending-${item}`}
                    onSelect={() => goToSearchPage(item)}
                  >
                    <Flame className="h-4 w-4 text-orange-500" />
                    <span className="text-xs font-semibold text-muted-foreground w-4">
                      {index + 1}
                    </span>
                    <span className="flex-1 truncate">{item}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {/* Product suggestions — when query has content */}
            {showProducts && (
              <CommandGroup heading={t('products')}>
                {products.map((product) => {
                  const primaryImage =
                    product.images?.find((img) => img.primary) ||
                    product.images?.[0];
                  return (
                    <CommandItem
                      key={product.id}
                      value={`product-${product.id}`}
                      onSelect={() => goToProduct(product.slug, product.name)}
                    >
                      <div className="relative h-10 w-10 overflow-hidden rounded bg-muted shrink-0">
                        <Image
                          src={primaryImage?.url || '/images/placeholder.svg'}
                          alt={product.name}
                          fill
                          className="object-cover"
                          sizes="40px"
                          placeholder="blur"
                          blurDataURL={getShimmerDataURL(40, 40)}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{product.name}</p>
                        <p className="text-xs text-primary font-medium">
                          {formatCurrency(product.price, 'VND', 'vi-VN')}
                        </p>
                      </div>
                    </CommandItem>
                  );
                })}
                <CommandItem
                  value="__search-for__"
                  onSelect={() => goToSearchPage(trimmed)}
                  className="border-t mt-1"
                >
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <span className="flex-1">
                    {t('searchFor', { query: trimmed })}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </CommandItem>
              </CommandGroup>
            )}

            {/* Loading state */}
            {hasQuery && isFetching && products.length === 0 && (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 animate-pulse"
                  >
                    <div className="h-10 w-10 rounded bg-muted" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-3/4 rounded bg-muted" />
                      <div className="h-3 w-1/4 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty state — searched but no results */}
            {showEmpty && (
              <CommandEmpty>
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {t('noResults')}
                  </p>
                  <button
                    type="button"
                    onClick={() => goToSearchPage(trimmed)}
                    className="text-sm text-primary hover:underline"
                  >
                    {t('searchFor', { query: trimmed })}
                  </button>
                </div>
              </CommandEmpty>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

