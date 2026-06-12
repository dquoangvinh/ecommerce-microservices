'use client';

import Image from 'next/image';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { ProductVariantOption, ProductVariant } from '@/types';

interface VariantSelectorProps {
  variantOptions: ProductVariantOption[];
  variants: ProductVariant[];
  selectedVariant: ProductVariant | null;
  onVariantChange: (variant: ProductVariant) => void;
}

export function VariantSelector({
  variantOptions,
  variants,
  selectedVariant,
  onVariantChange,
}: VariantSelectorProps) {
  const t = useTranslations('product');

  // Current selections: { "Màu sắc": "Cam Vũ Trụ", "Bộ nhớ": "256GB" }
  const currentSelections: Record<string, string> = selectedVariant?.optionValues ?? {};

  /**
   * When user clicks a value for an option, find the variant that matches
   * all current selections with this one replaced.
   */
  const handleSelect = (optionName: string, value: string) => {
    const newSelections = { ...currentSelections, [optionName]: value };

    // Find variant matching all new selections
    const matched = variants.find(
      (v) =>
        v.active &&
        Object.entries(newSelections).every(
          ([key, val]) => v.optionValues[key] === val
        )
    );

    if (matched) {
      onVariantChange(matched);
    } else {
      // Fallback: find any variant with this option value
      const fallback = variants.find(
        (v) => v.active && v.optionValues[optionName] === value
      );
      if (fallback) {
        onVariantChange(fallback);
      }
    }
  };

  /**
   * Resolve the imageUrl for a color value by finding
   * the first variant with that color value that has an imageUrl.
   */
  const getImageForValue = (optionName: string, value: string): string | undefined => {
    const variant = variants.find(
      (v) => v.optionValues[optionName] === value && v.imageUrl
    );
    return variant?.imageUrl;
  };

  return (
    <div className="space-y-5">
      {variantOptions.map((option) => {
        const selectedValue = currentSelections[option.name];
        const hasImages = option.values.some(
          (val) => getImageForValue(option.name, val) !== undefined
        );

        return (
          <div key={option.id}>
            <div className="text-sm font-medium mb-2.5">
              {option.name}:{' '}
              <span className="font-normal text-muted-foreground">
                {selectedValue}
              </span>
            </div>

            {hasImages ? (
              /* Color-style: thumbnail + label cards */
              <div className="flex flex-wrap gap-2">
                {option.values.map((value) => {
                  const imageUrl = getImageForValue(option.name, value);
                  const isSelected = selectedValue === value;

                  return (
                    <button
                      key={value}
                      onClick={() => handleSelect(option.name, value)}
                      className={cn(
                        'relative flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-sm transition-colors hover:border-primary/60',
                        isSelected
                          ? 'border-primary bg-primary/5'
                          : 'border-border'
                      )}
                    >
                      {imageUrl && (
                        <div className="relative h-[42px] w-[42px] shrink-0 overflow-hidden rounded-md bg-white">
                          <Image
                            src={imageUrl}
                            alt={value}
                            fill
                            className="object-contain p-0.5"
                            sizes="42px"
                          />
                        </div>
                      )}
                      <span className={cn('whitespace-nowrap', isSelected && 'font-medium')}>
                        {value}
                      </span>
                      {isSelected && (
                        <div className="absolute -top-px -right-px flex h-4 w-4 items-center justify-center rounded-bl-md rounded-tr-lg bg-primary">
                          <Check className="h-2.5 w-2.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Text-style: simple buttons (Storage, etc.) */
              <div className="flex flex-wrap gap-2">
                {option.values.map((value) => {
                  const isSelected = selectedValue === value;

                  return (
                    <button
                      key={value}
                      onClick={() => handleSelect(option.name, value)}
                      className={cn(
                        'relative rounded-lg border-2 px-4 py-2 text-sm transition-colors hover:border-primary/60',
                        isSelected
                          ? 'border-primary bg-primary/5 font-medium'
                          : 'border-border'
                      )}
                    >
                      {value}
                      {isSelected && (
                        <div className="absolute -top-px -right-px flex h-4 w-4 items-center justify-center rounded-bl-md rounded-tr-md bg-primary">
                          <Check className="h-2.5 w-2.5 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
