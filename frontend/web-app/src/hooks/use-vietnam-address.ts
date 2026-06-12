'use client';

import { useState, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addressDataApi, type AddressLocation } from '@/lib/api/addresses';

export interface VietnamAddressValue {
  provinceCode: string;
  provinceName: string;
  districtCode: string;
  districtName: string;
  wardCode: string;
  wardName: string;
}

export interface UseVietnamAddressOptions {
  initialProvinceCode?: string;
  initialDistrictCode?: string;
  initialWardCode?: string;
  onChange?: (value: VietnamAddressValue) => void;
}

export interface UseVietnamAddressReturn {
  // Selected values
  provinceCode: string;
  districtCode: string;
  wardCode: string;

  // Selected item details
  selectedProvince: AddressLocation | null;
  selectedDistrict: AddressLocation | null;
  selectedWard: AddressLocation | null;

  // Lists for dropdowns
  provinces: AddressLocation[];
  districts: AddressLocation[];
  wards: AddressLocation[];

  // Filtered lists (for search)
  filteredProvinces: AddressLocation[];
  filteredDistricts: AddressLocation[];
  filteredWards: AddressLocation[];

  // Loading states
  isLoadingProvinces: boolean;
  isLoadingDistricts: boolean;
  isLoadingWards: boolean;

  // Search states
  provinceSearch: string;
  districtSearch: string;
  wardSearch: string;

  // Handlers
  setProvinceCode: (code: string) => void;
  setDistrictCode: (code: string) => void;
  setWardCode: (code: string) => void;
  setProvinceSearch: (search: string) => void;
  setDistrictSearch: (search: string) => void;
  setWardSearch: (search: string) => void;
  reset: () => void;

  // Computed values
  fullAddress: string;
  isComplete: boolean;
  getValue: () => VietnamAddressValue;
}

/**
 * Hook for managing Vietnam address selection with cascading dropdowns.
 * Fetches data from the shipping-service backend (GHN master data) via API.
 * Province -> District -> Ward
 */
export function useVietnamAddress(
  options: UseVietnamAddressOptions = {}
): UseVietnamAddressReturn {
  const { initialProvinceCode = '', initialDistrictCode = '', initialWardCode = '', onChange } = options;

  // Selected codes
  const [provinceCode, setProvinceCodeState] = useState(initialProvinceCode);
  const [districtCode, setDistrictCodeState] = useState(initialDistrictCode);
  const [wardCode, setWardCodeState] = useState(initialWardCode);

  // Search states
  const [provinceSearch, setProvinceSearch] = useState('');
  const [districtSearch, setDistrictSearch] = useState('');
  const [wardSearch, setWardSearch] = useState('');

  // Fetch provinces (cached, loaded once)
  const { data: provincesResponse, isLoading: isLoadingProvinces } = useQuery({
    queryKey: ['address', 'provinces'],
    queryFn: () => addressDataApi.getProvinces(),
    staleTime: 24 * 60 * 60 * 1000, // 24 hours — provinces rarely change
    gcTime: 24 * 60 * 60 * 1000,
  });
  const provinces: AddressLocation[] = provincesResponse?.data ?? [];

  // Fetch districts for selected province (cached per province)
  const { data: districtsResponse, isLoading: isLoadingDistricts } = useQuery({
    queryKey: ['address', 'districts', provinceCode],
    queryFn: () => addressDataApi.getDistricts(provinceCode),
    enabled: !!provinceCode,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
  const districts: AddressLocation[] = districtsResponse?.data ?? [];

  // Fetch wards for selected district (cached per district)
  const { data: wardsResponse, isLoading: isLoadingWards } = useQuery({
    queryKey: ['address', 'wards', districtCode],
    queryFn: () => addressDataApi.getWards(districtCode),
    enabled: !!districtCode,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
  const wards: AddressLocation[] = wardsResponse?.data ?? [];

  // Filter provinces by search
  const filteredProvinces = useMemo(() => {
    if (!provinceSearch.trim()) return provinces;
    const search = provinceSearch.toLowerCase().trim();
    return provinces.filter((p) => p.name.toLowerCase().includes(search));
  }, [provinces, provinceSearch]);

  // Filter districts by search
  const filteredDistricts = useMemo(() => {
    if (!districtSearch.trim()) return districts;
    const search = districtSearch.toLowerCase().trim();
    return districts.filter((d) => d.name.toLowerCase().includes(search));
  }, [districts, districtSearch]);

  // Filter wards by search
  const filteredWards = useMemo(() => {
    if (!wardSearch.trim()) return wards;
    const search = wardSearch.toLowerCase().trim();
    return wards.filter((w) => w.name.toLowerCase().includes(search));
  }, [wards, wardSearch]);

  // Get selected items
  const selectedProvince = useMemo(
    () => provinces.find((p) => p.code === provinceCode) || null,
    [provinces, provinceCode]
  );

  const selectedDistrict = useMemo(
    () => districts.find((d) => d.code === districtCode) || null,
    [districts, districtCode]
  );

  const selectedWard = useMemo(
    () => wards.find((w) => w.code === wardCode) || null,
    [wards, wardCode]
  );

  // Notify onChange when value changes
  const notifyChange = useCallback(
    (newProvince: string, newDistrict: string, newWard: string) => {
      if (onChange) {
        // Resolve names from current data
        const pName = provinces.find((p) => p.code === newProvince)?.name || '';
        const dName = districts.find((d) => d.code === newDistrict)?.name || '';
        const wName = wards.find((w) => w.code === newWard)?.name || '';
        onChange({
          provinceCode: newProvince,
          provinceName: pName,
          districtCode: newDistrict,
          districtName: dName,
          wardCode: newWard,
          wardName: wName,
        });
      }
    },
    [onChange, provinces, districts, wards]
  );

  // Handlers with cascading reset
  const setProvinceCode = useCallback(
    (code: string) => {
      setProvinceCodeState(code);
      setDistrictCodeState('');
      setWardCodeState('');
      setDistrictSearch('');
      setWardSearch('');
      notifyChange(code, '', '');
    },
    [notifyChange]
  );

  const setDistrictCode = useCallback(
    (code: string) => {
      setDistrictCodeState(code);
      setWardCodeState('');
      setWardSearch('');
      notifyChange(provinceCode, code, '');
    },
    [provinceCode, notifyChange]
  );

  const setWardCode = useCallback(
    (code: string) => {
      setWardCodeState(code);
      notifyChange(provinceCode, districtCode, code);
    },
    [provinceCode, districtCode, notifyChange]
  );

  // Reset all selections
  const reset = useCallback(() => {
    setProvinceCodeState('');
    setDistrictCodeState('');
    setWardCodeState('');
    setProvinceSearch('');
    setDistrictSearch('');
    setWardSearch('');
    notifyChange('', '', '');
  }, [notifyChange]);

  // Get formatted full address
  const fullAddress = useMemo(() => {
    const parts: string[] = [];
    if (selectedWard) parts.push(selectedWard.name);
    if (selectedDistrict) parts.push(selectedDistrict.name);
    if (selectedProvince) parts.push(selectedProvince.name);
    return parts.join(', ');
  }, [selectedProvince, selectedDistrict, selectedWard]);

  // Check if address is complete
  const isComplete = Boolean(provinceCode && districtCode && wardCode);

  // Get current value as object
  const getValue = useCallback((): VietnamAddressValue => {
    return {
      provinceCode,
      provinceName: selectedProvince?.name || '',
      districtCode,
      districtName: selectedDistrict?.name || '',
      wardCode,
      wardName: selectedWard?.name || '',
    };
  }, [provinceCode, districtCode, wardCode, selectedProvince, selectedDistrict, selectedWard]);

  return {
    provinceCode,
    districtCode,
    wardCode,
    selectedProvince,
    selectedDistrict,
    selectedWard,
    provinces,
    districts,
    wards,
    filteredProvinces,
    filteredDistricts,
    filteredWards,
    isLoadingProvinces,
    isLoadingDistricts,
    isLoadingWards,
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
    fullAddress,
    isComplete,
    getValue,
  };
}

export default useVietnamAddress;
