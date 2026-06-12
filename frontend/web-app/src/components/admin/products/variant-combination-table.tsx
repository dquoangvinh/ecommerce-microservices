'use client';

import { useMemo, useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ClassificationData } from './variant-classification';

export interface VariantRow {
  price: number;
  compareAtPrice?: number;
  sku: string;
  imageUrl?: string;
  defaultVariant: boolean;
  sortOrder: number;
  optionValues: Record<string, string>;
}

interface VariantCombinationTableProps {
  classifications: ClassificationData[];
  variants: VariantRow[];
  onChange: (variants: VariantRow[]) => void;
}

function comboKey(optionValues: Record<string, string>): string {
  return Object.values(optionValues).join('|');
}

function generateCombinations(classifications: ClassificationData[]): Record<string, string>[] {
  const valid = classifications.filter((c) => c.name && c.values.length > 0);
  if (valid.length === 0) return [];

  if (valid.length === 1) {
    return valid[0].values.map((v) => ({ [valid[0].name]: v }));
  }

  // Cartesian product of 2 dimensions
  const combos: Record<string, string>[] = [];
  for (const v1 of valid[0].values) {
    for (const v2 of valid[1].values) {
      combos.push({ [valid[0].name]: v1, [valid[1].name]: v2 });
    }
  }
  return combos;
}

export function VariantCombinationTable({
  classifications,
  variants,
  onChange,
}: VariantCombinationTableProps) {
  const t = useTranslations('admin.products.form.fields');
  const [batchPrice, setBatchPrice] = useState('');
  const [batchSku, setBatchSku] = useState('');

  const combinations = useMemo(() => generateCombinations(classifications), [classifications]);

  // Get dimension names for table headers
  const dimensionNames = useMemo(
    () => classifications.filter((c) => c.name && c.values.length > 0).map((c) => c.name),
    [classifications]
  );

  // Build a map of existing variants for quick lookup
  const variantsMap = useMemo(() => {
    const map = new Map<string, VariantRow>();
    variants.forEach((v) => map.set(comboKey(v.optionValues), v));
    return map;
  }, [variants]);

  // Get the variant row for a combination, or create a default
  const getVariantForCombo = useCallback(
    (combo: Record<string, string>, index: number): VariantRow => {
      const key = comboKey(combo);
      const existing = variantsMap.get(key);
      if (existing) return existing;
      // Get image from first classification if available
      const firstClassification = classifications[0];
      const firstValue = combo[firstClassification?.name];
      const imageUrl = firstClassification?.images?.[firstValue] || '';
      return {
        price: 0,
        sku: '',
        imageUrl,
        defaultVariant: index === 0,
        sortOrder: index,
        optionValues: combo,
      };
    },
    [variantsMap, classifications]
  );

  // Sync combinations to variant rows
  const syncedVariants = useMemo(() => {
    return combinations.map((combo, i) => getVariantForCombo(combo, i));
  }, [combinations, getVariantForCombo]);

  const handleFieldChange = useCallback(
    (index: number, field: keyof VariantRow, value: string | number) => {
      const updated = syncedVariants.map((v, i) => {
        if (i !== index) return v;
        return { ...v, [field]: value };
      });
      onChange(updated);
    },
    [syncedVariants, onChange]
  );

  const handleBatchApply = useCallback(() => {
    const updated = syncedVariants.map((v) => ({
      ...v,
      ...(batchPrice ? { price: Number(batchPrice) } : {}),
      ...(batchSku ? { sku: batchSku } : {}),
    }));
    onChange(updated);
    setBatchPrice('');
    setBatchSku('');
  }, [syncedVariants, batchPrice, batchSku, onChange]);

  if (combinations.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        {t('noVariants')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium text-balance">{t('variantTableTitle')}</h4>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              {dimensionNames.map((name) => (
                <th key={name} className="px-3 py-2 text-left font-medium">
                  {name}
                </th>
              ))}
              <th className="px-3 py-2 text-left font-medium">
                {t('variantPrice')} *
              </th>
              <th className="px-3 py-2 text-left font-medium">
                {t('variantSku')}
              </th>
            </tr>
            {/* Batch apply row */}
            <tr className="border-b bg-muted/30">
              <td colSpan={dimensionNames.length} className="px-3 py-2 text-xs text-muted-foreground">
                {t('applyAll')}
              </td>
              <td className="px-3 py-1.5">
                <Input
                  type="number"
                  value={batchPrice}
                  onChange={(e) => setBatchPrice(e.target.value)}
                  placeholder="0"
                  className="h-8 text-sm tabular-nums"
                  name="batchPrice"
                  autoComplete="off"
                />
              </td>
              <td className="px-3 py-1.5">
                <div className="flex gap-1">
                  <Input
                    value={batchSku}
                    onChange={(e) => setBatchSku(e.target.value)}
                    placeholder="SKU"
                    className="h-8 text-sm"
                    name="batchSku"
                    autoComplete="off"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0"
                    onClick={handleBatchApply}
                    disabled={!batchPrice && !batchSku}
                  >
                    {t('apply')}
                  </Button>
                </div>
              </td>
            </tr>
          </thead>
          <tbody>
            {syncedVariants.map((variant, index) => (
              <tr
                key={comboKey(variant.optionValues)}
                className={cn('border-b last:border-b-0', index % 2 === 0 && 'bg-background')}
              >
                {dimensionNames.map((name) => (
                  <td key={name} className="px-3 py-2 text-sm">
                    {variant.optionValues[name]}
                  </td>
                ))}
                <td className="px-3 py-1.5">
                  <Input
                    type="number"
                    value={variant.price || ''}
                    onChange={(e) => handleFieldChange(index, 'price', Number(e.target.value))}
                    placeholder="0"
                    className={cn('h-8 text-sm tabular-nums', !variant.price && 'border-destructive')}
                    name={`variant-price-${index}`}
                    autoComplete="off"
                  />
                </td>
                <td className="px-3 py-1.5">
                  <Input
                    value={variant.sku}
                    onChange={(e) => handleFieldChange(index, 'sku', e.target.value)}
                    placeholder="SKU"
                    className="h-8 text-sm"
                    name={`variant-sku-${index}`}
                    autoComplete="off"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
