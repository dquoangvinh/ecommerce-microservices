import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Check if an image URL points to LocalStack S3 (local dev).
 * Used to bypass Next.js Image optimization for local S3 URLs.
 * Production AWS S3 URLs will still be optimized normally.
 */
export function isLocalS3Url(url: string): boolean {
  return url.includes('localhost.localstack.cloud') || url.includes('localhost:4566');
}

/**
 * Format a number as currency
 * @param amount - The amount to format
 * @param currency - The currency code (default: VND)
 * @param locale - The locale to use for formatting (default: vi-VN)
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = 'VND',
  locale: string = 'vi-VN'
): string {
  const numericAmount = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numericAmount);
}

/**
 * Format a date string or Date object
 * @param date - The date to format
 * @param options - Intl.DateTimeFormat options
 * @param locale - The locale to use for formatting
 */
export function formatDate(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
  locale: string = 'vi-VN'
): string {
  if (!date) return '';

  const dateObj = typeof date === 'string' ? new Date(date) : date;

  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  }).format(dateObj);
}

/**
 * Format a date with time
 */
export function formatDateTime(
  date: string | Date | null | undefined,
  locale: string = 'vi-VN'
): string {
  return formatDate(date, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }, locale);
}

/**
 * Badge variant classes — replaces shadcn Badge component.
 * Usage: <span className={cn(badgeClasses("secondary"), "extra")}>text</span>
 */
const BADGE_BASE =
  "inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 overflow-hidden";

const BADGE_VARIANTS = {
  default: "border-transparent bg-primary text-primary-foreground",
  secondary: "border-transparent bg-secondary text-secondary-foreground",
  destructive: "border-transparent bg-destructive text-white",
  outline: "text-foreground",
} as const;

export type BadgeVariant = keyof typeof BADGE_VARIANTS;

export function badgeClasses(variant: BadgeVariant = "default") {
  return `${BADGE_BASE} ${BADGE_VARIANTS[variant]}`;
}

// Note: For lazy loading utilities, import directly from '@/lib/utils/lazy-load'
// in client components (files with 'use client' directive)
