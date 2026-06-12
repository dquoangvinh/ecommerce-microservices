/**
 * Vietnam Address Types
 *
 * Address data is now fetched dynamically from the backend
 * (GHN master data) instead of using static data.
 *
 * @see src/lib/api/addresses.ts — addressDataApi
 * @see src/hooks/use-vietnam-address.ts — useVietnamAddress hook
 */

export interface Ward {
  code: string;
  name: string;
}

export interface District {
  code: string;
  name: string;
  wards: Ward[];
}

export interface Province {
  code: string;
  name: string;
  districts: District[];
}
