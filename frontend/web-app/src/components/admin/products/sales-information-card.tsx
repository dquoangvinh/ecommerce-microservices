'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { UseFormReturn } from 'react-hook-form';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { VariantClassification, type ClassificationData } from './variant-classification';
import { VariantCombinationTable, type VariantRow } from './variant-combination-table';

// VND formatting hint component
function VndHint({ value }: { value: number | undefined }) {
  const t = useTranslations('admin.products.form');
  if (!value || value <= 0) return null;
  return (
    <p className="text-xs text-muted-foreground tabular-nums">
      {t('vndFormat', { formatted: formatCurrency(value, 'VND', 'vi-VN') })}
    </p>
  );
}

interface SalesInformationCardProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: UseFormReturn<any>;
}

export function SalesInformationCard({ form }: SalesInformationCardProps) {
  const t = useTranslations('admin.products.form');
  const tf = useTranslations('admin.products.form.fields');
  const { control, watch, setValue } = form;

  const hasVariants = watch('hasVariants') || false;
  const price = watch('price');

  // Classification state (managed locally, synced to form on change)
  const [classifications, setClassifications] = useState<ClassificationData[]>([
    { name: '', values: [], images: {} },
  ]);
  const [showImages, setShowImages] = useState(false);

  // Variant rows synced to form
  const variants: VariantRow[] = watch('variants') || [];

  // Sync classifications → form.variantOptions
  useEffect(() => {
    if (!hasVariants) return;
    const validOptions = classifications
      .filter((c) => c.name && c.values.length > 0)
      .map((c, i) => ({
        name: c.name,
        displayOrder: i,
        values: c.values,
      }));
    setValue('variantOptions', validOptions, { shouldValidate: false });
  }, [classifications, hasVariants, setValue]);

  // When classification values change, auto-sync variant images from classification
  useEffect(() => {
    if (!hasVariants || !classifications[0]) return;
    const firstClass = classifications[0];
    if (!showImages || Object.keys(firstClass.images).length === 0) return;

    // Update imageUrl in existing variants based on first classification image
    const updated = variants.map((v) => {
      const firstValue = v.optionValues[firstClass.name];
      const imageUrl = firstClass.images[firstValue] || v.imageUrl || '';
      if (imageUrl !== v.imageUrl) return { ...v, imageUrl };
      return v;
    });
    if (JSON.stringify(updated) !== JSON.stringify(variants)) {
      setValue('variants', updated, { shouldValidate: false });
    }
  }, [classifications, showImages, hasVariants]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClassificationChange = useCallback((index: number, data: ClassificationData) => {
    setClassifications((prev) => {
      const updated = [...prev];
      updated[index] = data;
      return updated;
    });
  }, []);

  const handleAddClassification = useCallback(() => {
    if (classifications.length >= 2) return;
    setClassifications((prev) => [...prev, { name: '', values: [], images: {} }]);
  }, [classifications.length]);

  const handleRemoveClassification = useCallback((index: number) => {
    setClassifications((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleVariantsChange = useCallback((newVariants: VariantRow[]) => {
    setValue('variants', newVariants, { shouldDirty: true, shouldValidate: false });
  }, [setValue]);

  const handleToggleVariants = useCallback((checked: boolean) => {
    setValue('hasVariants', checked, { shouldDirty: true });
    if (!checked) {
      // Reset variant data when toggling off
      setValue('variantOptions', [], { shouldValidate: false });
      setValue('variants', [], { shouldValidate: false });
      setClassifications([{ name: '', values: [], images: {} }]);
      setShowImages(false);
    }
  }, [setValue]);

  // Collect used classification names to prevent duplicates
  const usedNames = useMemo(
    () => classifications.map((c) => c.name).filter(Boolean),
    [classifications]
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-balance">{t('sections.salesInfo')}</CardTitle>
            <CardDescription>{t('sections.salesInfoDesc')}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="variant-toggle" className="text-sm font-medium cursor-pointer">
              {tf('enableVariants')}
            </label>
            <Switch
              id="variant-toggle"
              checked={hasVariants}
              onCheckedChange={handleToggleVariants}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!hasVariants ? (
          /* ========== NO VARIANTS MODE ========== */
          <div className="space-y-4">
            {/* Price */}
            <FormField
              control={control}
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tf('price')} *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      placeholder={tf('pricePlaceholder')}
                      autoComplete="off"
                      className="max-w-xs"
                    />
                  </FormControl>
                  <VndHint value={price} />
                  <FormMessage>{t('validation.priceMin')}</FormMessage>
                </FormItem>
              )}
            />

            {/* SKU */}
            <FormField
              control={control}
              name="sku"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tf('sku')} *</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={tf('skuPlaceholder')}
                      className="max-w-xs"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormMessage>{t('validation.skuRequired')}</FormMessage>
                </FormItem>
              )}
            />

            {/* Stock Quantity */}
            <FormField
              control={control}
              name="stockQuantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tf('stockQuantity')} *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      placeholder={tf('stockQuantityPlaceholder')}
                      autoComplete="off"
                      className="max-w-xs"
                    />
                  </FormControl>
                  <FormMessage>{t('validation.stockMin')}</FormMessage>
                </FormItem>
              )}
            />
          </div>
        ) : (
          /* ========== VARIANTS MODE ========== */
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">{tf('enableVariantsHint')}</p>

            {/* Classification sections */}
            {classifications.map((cls, index) => (
              <VariantClassification
                key={index}
                index={index}
                data={cls}
                onChange={(data) => handleClassificationChange(index, data)}
                onRemove={index > 0 ? () => handleRemoveClassification(index) : undefined}
                showImages={index === 0 ? showImages : false}
                onToggleImages={index === 0 ? setShowImages : undefined}
                usedNames={usedNames}
              />
            ))}

            {/* Add classification button */}
            {classifications.length < 2 && (
              <Button type="button" variant="outline" size="sm" onClick={handleAddClassification}>
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                {tf('addClassification')}
              </Button>
            )}

            {/* Variant combination table */}
            <VariantCombinationTable
              classifications={classifications}
              variants={variants}
              onChange={handleVariantsChange}
            />

            {/* Validation errors */}
            <FormField
              control={control}
              name="variantOptions"
              render={() => (
                <FormItem>
                  <FormMessage>{t('validation.needClassification')}</FormMessage>
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="variants"
              render={() => (
                <FormItem>
                  <FormMessage>{t('validation.needVariant')}</FormMessage>
                </FormItem>
              )}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
