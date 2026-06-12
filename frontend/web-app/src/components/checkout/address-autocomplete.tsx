'use client';

import * as React from 'react';
import { useState, useCallback, useEffect } from 'react';
import { Check, ChevronsUpDown, MapPin, X, Edit2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Input } from '@/components/ui/input';

import { useVietnamAddress, type VietnamAddressValue } from '@/hooks/use-vietnam-address';

export interface AddressAutocompleteProps {
  /** Initial province code */
  initialProvinceCode?: string;
  /** Initial district code */
  initialDistrictCode?: string;
  /** Initial ward code */
  initialWardCode?: string;
  /** Callback when address changes */
  onChange?: (value: VietnamAddressValue) => void;
  /** Callback when full address (city/state) values should be updated in form */
  onAddressSelect?: (city: string, state: string, ward: string) => void;
  /** Whether the component is disabled */
  disabled?: boolean;
  /** Show labels in Vietnamese */
  vietnameseLabels?: boolean;
  /** Additional className for the container */
  className?: string;
  /** Enable manual input fallback */
  allowManualInput?: boolean;
  /** Error messages for each field */
  errors?: {
    province?: string;
    district?: string;
    ward?: string;
  };
}

/**
 * Vietnam Address Autocomplete Component
 *
 * Provides cascading dropdowns for selecting Vietnamese addresses:
 * Province/City -> District -> Ward
 *
 * Features:
 * - Searchable dropdowns with Vietnamese data
 * - Cascading selection (selecting province resets district and ward)
 * - Vietnamese and English labels
 * - Mobile responsive
 * - Dark mode support
 * - Fallback to manual text input
 */
export function AddressAutocomplete({
  initialProvinceCode = '',
  initialDistrictCode = '',
  initialWardCode = '',
  onChange,
  onAddressSelect,
  disabled = false,
  vietnameseLabels = true,
  className,
  allowManualInput = true,
  errors,
}: AddressAutocompleteProps) {
  // Manual input mode state
  const [isManualMode, setIsManualMode] = useState(false);
  const [manualProvince, setManualProvince] = useState('');
  const [manualDistrict, setManualDistrict] = useState('');
  const [manualWard, setManualWard] = useState('');

  // Popover open states
  const [provinceOpen, setProvinceOpen] = useState(false);
  const [districtOpen, setDistrictOpen] = useState(false);
  const [wardOpen, setWardOpen] = useState(false);

  // Use the Vietnam address hook
  const {
    provinceCode,
    districtCode,
    wardCode,
    selectedProvince,
    selectedDistrict,
    selectedWard,
    filteredProvinces,
    filteredDistricts,
    filteredWards,
    provinceSearch,
    districtSearch,
    wardSearch,
    setProvinceCode,
    setDistrictCode,
    setWardCode,
    setProvinceSearch,
    setDistrictSearch,
    setWardSearch,
    reset,
  } = useVietnamAddress({
    initialProvinceCode,
    initialDistrictCode,
    initialWardCode,
    onChange,
  });

  // Labels
  const labels = vietnameseLabels
    ? {
        province: 'Tinh/Thanh pho',
        district: 'Quan/Huyen',
        ward: 'Phuong/Xa',
        selectProvince: 'Chon tinh/thanh pho...',
        selectDistrict: 'Chon quan/huyen...',
        selectWard: 'Chon phuong/xa...',
        searchProvince: 'Tim tinh/thanh pho...',
        searchDistrict: 'Tim quan/huyen...',
        searchWard: 'Tim phuong/xa...',
        noProvinceFound: 'Khong tim thay tinh/thanh pho',
        noDistrictFound: 'Khong tim thay quan/huyen',
        noWardFound: 'Khong tim thay phuong/xa',
        selectProvinceFirst: 'Vui long chon tinh/thanh pho truoc',
        selectDistrictFirst: 'Vui long chon quan/huyen truoc',
        manualInput: 'Nhap thu cong',
        useDropdown: 'Su dung danh sach',
      }
    : {
        province: 'Province/City',
        district: 'District',
        ward: 'Ward/Commune',
        selectProvince: 'Select province/city...',
        selectDistrict: 'Select district...',
        selectWard: 'Select ward...',
        searchProvince: 'Search province/city...',
        searchDistrict: 'Search district...',
        searchWard: 'Search ward...',
        noProvinceFound: 'No province/city found',
        noDistrictFound: 'No district found',
        noWardFound: 'No ward found',
        selectProvinceFirst: 'Please select a province/city first',
        selectDistrictFirst: 'Please select a district first',
        manualInput: 'Enter manually',
        useDropdown: 'Use dropdown',
      };

  // Notify parent when selection changes
  useEffect(() => {
    if (onAddressSelect && !isManualMode) {
      onAddressSelect(
        selectedProvince?.name || '',
        selectedDistrict?.name || '',
        selectedWard?.name || ''
      );
    }
  }, [selectedProvince, selectedDistrict, selectedWard, onAddressSelect, isManualMode]);

  // Handle manual mode changes
  const handleManualChange = useCallback(() => {
    if (onAddressSelect && isManualMode) {
      onAddressSelect(manualProvince, manualDistrict, manualWard);
    }
    if (onChange && isManualMode) {
      onChange({
        provinceCode: '',
        provinceName: manualProvince,
        districtCode: '',
        districtName: manualDistrict,
        wardCode: '',
        wardName: manualWard,
      });
    }
  }, [isManualMode, manualProvince, manualDistrict, manualWard, onAddressSelect, onChange]);

  useEffect(() => {
    handleManualChange();
  }, [manualProvince, manualDistrict, manualWard, handleManualChange]);

  // Toggle between manual and dropdown mode
  const toggleManualMode = useCallback(() => {
    setIsManualMode((prev) => !prev);
    if (!isManualMode) {
      // Switching to manual mode - copy current values
      setManualProvince(selectedProvince?.name || '');
      setManualDistrict(selectedDistrict?.name || '');
      setManualWard(selectedWard?.name || '');
    } else {
      // Switching back to dropdown mode - reset
      setManualProvince('');
      setManualDistrict('');
      setManualWard('');
      reset();
    }
  }, [isManualMode, selectedProvince, selectedDistrict, selectedWard, reset]);

  // Handle province selection
  const handleProvinceSelect = useCallback(
    (code: string) => {
      setProvinceCode(code);
      setProvinceOpen(false);
      setProvinceSearch('');
    },
    [setProvinceCode, setProvinceSearch]
  );

  // Handle district selection
  const handleDistrictSelect = useCallback(
    (code: string) => {
      setDistrictCode(code);
      setDistrictOpen(false);
      setDistrictSearch('');
    },
    [setDistrictCode, setDistrictSearch]
  );

  // Handle ward selection
  const handleWardSelect = useCallback(
    (code: string) => {
      setWardCode(code);
      setWardOpen(false);
      setWardSearch('');
    },
    [setWardCode, setWardSearch]
  );

  // Manual input mode
  if (isManualMode) {
    return (
      <div className={cn('space-y-4', className)}>
        {/* Mode toggle */}
        {allowManualInput && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleManualMode}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              <ChevronsUpDown className="mr-1 h-3 w-3" />
              {labels.useDropdown}
            </Button>
          </div>
        )}

        {/* Province/City Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="manual-province">{labels.province}</label>
          <Input
            id="manual-province"
            value={manualProvince}
            onChange={(e) => setManualProvince(e.target.value)}
            placeholder={labels.selectProvince}
            disabled={disabled}
            className={cn(errors?.province && 'border-destructive')}
          />
          {errors?.province && (
            <p className="text-sm text-destructive">{errors.province}</p>
          )}
        </div>

        {/* District Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="manual-district">{labels.district}</label>
          <Input
            id="manual-district"
            value={manualDistrict}
            onChange={(e) => setManualDistrict(e.target.value)}
            placeholder={labels.selectDistrict}
            disabled={disabled}
            className={cn(errors?.district && 'border-destructive')}
          />
          {errors?.district && (
            <p className="text-sm text-destructive">{errors.district}</p>
          )}
        </div>

        {/* Ward Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="manual-ward">{labels.ward}</label>
          <Input
            id="manual-ward"
            value={manualWard}
            onChange={(e) => setManualWard(e.target.value)}
            placeholder={labels.selectWard}
            disabled={disabled}
            className={cn(errors?.ward && 'border-destructive')}
          />
          {errors?.ward && (
            <p className="text-sm text-destructive">{errors.ward}</p>
          )}
        </div>
      </div>
    );
  }

  // Dropdown mode
  return (
    <div className={cn('space-y-4', className)}>
      {/* Mode toggle */}
      {allowManualInput && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggleManualMode}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            <Edit2 className="mr-1 h-3 w-3" />
            {labels.manualInput}
          </Button>
        </div>
      )}

      {/* Province/City Dropdown */}
      <div className="space-y-2">
        <label className="text-sm font-medium">{labels.province}</label>
        <Popover open={provinceOpen} onOpenChange={setProvinceOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={provinceOpen}
              disabled={disabled}
              className={cn(
                'w-full justify-between font-normal',
                !provinceCode && 'text-muted-foreground',
                errors?.province && 'border-destructive'
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin className="h-4 w-4 shrink-0 opacity-50" />
                {selectedProvince?.name || labels.selectProvince}
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder={labels.searchProvince}
                value={provinceSearch}
                onValueChange={setProvinceSearch}
              />
              <CommandList>
                <CommandEmpty>{labels.noProvinceFound}</CommandEmpty>
                <CommandGroup>
                  {filteredProvinces.map((province) => (
                    <CommandItem
                      key={province.code}
                      value={province.code}
                      onSelect={handleProvinceSelect}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          provinceCode === province.code ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      <span>{province.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {errors?.province && (
          <p className="text-sm text-destructive">{errors.province}</p>
        )}
      </div>

      {/* District Dropdown */}
      <div className="space-y-2">
        <label className="text-sm font-medium">{labels.district}</label>
        <Popover open={districtOpen} onOpenChange={setDistrictOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={districtOpen}
              disabled={disabled || !provinceCode}
              className={cn(
                'w-full justify-between font-normal',
                !districtCode && 'text-muted-foreground',
                errors?.district && 'border-destructive'
              )}
            >
              <span className="truncate">
                {!provinceCode
                  ? labels.selectProvinceFirst
                  : selectedDistrict?.name || labels.selectDistrict}
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder={labels.searchDistrict}
                value={districtSearch}
                onValueChange={setDistrictSearch}
              />
              <CommandList>
                <CommandEmpty>{labels.noDistrictFound}</CommandEmpty>
                <CommandGroup>
                  {filteredDistricts.map((district) => (
                    <CommandItem
                      key={district.code}
                      value={district.code}
                      onSelect={handleDistrictSelect}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          districtCode === district.code ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      <span>{district.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {errors?.district && (
          <p className="text-sm text-destructive">{errors.district}</p>
        )}
      </div>

      {/* Ward Dropdown */}
      <div className="space-y-2">
        <label className="text-sm font-medium">{labels.ward}</label>
        <Popover open={wardOpen} onOpenChange={setWardOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={wardOpen}
              disabled={disabled || !districtCode}
              className={cn(
                'w-full justify-between font-normal',
                !wardCode && 'text-muted-foreground',
                errors?.ward && 'border-destructive'
              )}
            >
              <span className="truncate">
                {!districtCode
                  ? labels.selectDistrictFirst
                  : selectedWard?.name || labels.selectWard}
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder={labels.searchWard}
                value={wardSearch}
                onValueChange={setWardSearch}
              />
              <CommandList>
                <CommandEmpty>{labels.noWardFound}</CommandEmpty>
                <CommandGroup>
                  {filteredWards.map((ward) => (
                    <CommandItem
                      key={ward.code}
                      value={ward.code}
                      onSelect={handleWardSelect}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          wardCode === ward.code ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      <span>{ward.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {errors?.ward && (
          <p className="text-sm text-destructive">{errors.ward}</p>
        )}
      </div>

      {/* Selected Address Preview */}
      {(selectedProvince || selectedDistrict || selectedWard) && (
        <div className="rounded-md bg-muted/50 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" />
              <div className="text-sm">
                <p className="font-medium">Dia chi da chon:</p>
                <p className="text-muted-foreground">
                  {[selectedWard?.name, selectedDistrict?.name, selectedProvince?.name]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={reset}
              className="h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Clear selection</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default AddressAutocomplete;
