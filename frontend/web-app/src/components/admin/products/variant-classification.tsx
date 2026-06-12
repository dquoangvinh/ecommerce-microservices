'use client';

import { useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ImagePlus, X, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import Image from 'next/image';
const MAX_VALUES = 20;

const PRESET_OPTIONS = [
  { value: 'color', labelKey: 'presetColor' },
  { value: 'size', labelKey: 'presetSize' },
  { value: 'storage', labelKey: 'presetStorage' },
  { value: 'material', labelKey: 'presetMaterial' },
  { value: 'custom', labelKey: 'presetCustom' },
] as const;

export interface ClassificationData {
  name: string;
  values: string[];
  images: Record<string, string>; // value -> imageUrl
}

interface VariantClassificationProps {
  index: number;
  data: ClassificationData;
  onChange: (data: ClassificationData) => void;
  onRemove?: () => void;
  showImages?: boolean;
  onToggleImages?: (show: boolean) => void;
  usedNames: string[];
}

export function VariantClassification({
  index,
  data,
  onChange,
  onRemove,
  showImages,
  onToggleImages,
  usedNames,
}: VariantClassificationProps) {
  const t = useTranslations('admin.products.form.fields');
  const [inputValue, setInputValue] = useState('');
  const [isCustomName, setIsCustomName] = useState(false);
  const [customNameValue, setCustomNameValue] = useState('');

  const presetLabels: Record<string, string> = {
    color: t('presetColor'),
    size: t('presetSize'),
    storage: t('presetStorage'),
    material: t('presetMaterial'),
  };

  const handleSelectPreset = useCallback((preset: string) => {
    if (preset === 'custom') {
      setIsCustomName(true);
      setCustomNameValue('');
      return;
    }
    const label = presetLabels[preset] || preset;
    onChange({ ...data, name: label });
    setIsCustomName(false);
  }, [data, onChange, presetLabels]);

  const handleCustomNameConfirm = useCallback(() => {
    if (customNameValue.trim()) {
      onChange({ ...data, name: customNameValue.trim() });
      setIsCustomName(false);
    }
  }, [customNameValue, data, onChange]);

  const handleAddValue = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed || data.values.length >= MAX_VALUES) return;
    if (data.values.includes(trimmed)) return;
    onChange({ ...data, values: [...data.values, trimmed] });
    setInputValue('');
  }, [inputValue, data, onChange]);

  const handleRemoveValue = useCallback((value: string) => {
    const newImages = { ...data.images };
    delete newImages[value];
    onChange({
      ...data,
      values: data.values.filter((v) => v !== value),
      images: newImages,
    });
  }, [data, onChange]);

  const currentPreset = Object.entries(presetLabels).find(([, label]) => label === data.name)?.[0];

  return (
    <div className="rounded-lg border p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-balance">
          {t('classification', { index: index + 1 })}
        </h4>
        {onRemove && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            {t('removeClassification')}
          </Button>
        )}
      </div>

      {/* Classification name */}
      <div className="space-y-2">
        <label htmlFor={`classification-name-${index}`} className="text-sm text-muted-foreground">{t('classificationName')}</label>
        {isCustomName ? (
          <div className="flex gap-2">
            <Input
              id={`classification-name-${index}`}
              value={customNameValue}
              onChange={(e) => setCustomNameValue(e.target.value)}
              placeholder={t('classificationNamePlaceholder')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCustomNameConfirm();
                }
              }}
              className="max-w-xs"
              name={`classificationName-${index}`}
              autoComplete="off"
            />
            <Button type="button" size="sm" onClick={handleCustomNameConfirm} disabled={!customNameValue.trim()}>
              OK
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsCustomName(false)} aria-label={t('removeClassification')}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <Select
            value={currentPreset || ''}
            onValueChange={handleSelectPreset}
            name={`classificationPreset-${index}`}
          >
            <SelectTrigger className="max-w-xs" id={`classification-name-${index}`}>
              <SelectValue placeholder={data.name || t('classificationNamePlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {PRESET_OPTIONS.map((opt) => {
                const label = t(opt.labelKey);
                const isUsed = opt.value !== 'custom' && usedNames.includes(label) && label !== data.name;
                return (
                  <SelectItem key={opt.value} value={opt.value} disabled={isUsed}>
                    {label}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Image toggle (only for index 0) */}
      {index === 0 && onToggleImages && (
        <label htmlFor={`show-images-${index}`} className="flex items-center gap-2 cursor-pointer text-sm">
          <input
            id={`show-images-${index}`}
            type="checkbox"
            checked={showImages}
            onChange={(e) => onToggleImages(e.target.checked)}
            className="rounded border-gray-300"
            name={`showImages-${index}`}
          />
          {t('addImage')}
        </label>
      )}

      {/* Option values */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {data.values.map((value) => (
            <div key={value} className="flex flex-col items-center gap-1">
              {/* Image for first classification */}
              {index === 0 && showImages && (
                <div
                  className={cn(
                    'relative h-16 w-16 rounded-md border-2 border-dashed flex items-center justify-center overflow-hidden'
                  )}
                >
                  {data.images[value] ? (
                    <Image
                      src={data.images[value]}
                      alt={value}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  )}
                </div>
              )}
              {/* Value tag */}
              <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1 text-sm">
                {value}
                <button
                  type="button"
                  onClick={() => handleRemoveValue(value)}
                  className="ml-0.5 text-muted-foreground hover:text-foreground"
                  aria-label={`${t('removeClassification')} ${value}`}
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            </div>
          ))}
        </div>

        {/* Input for new value */}
        {data.values.length < MAX_VALUES && (
          <div className="flex gap-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={t('optionValuePlaceholder')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddValue();
                }
              }}
              className="max-w-xs"
              name={`optionValue-${index}`}
              autoComplete="off"
            />
            <span className="text-xs text-muted-foreground self-center tabular-nums">
              {data.values.length}/{MAX_VALUES}
            </span>
          </div>
        )}
      </div>

    </div>
  );
}
