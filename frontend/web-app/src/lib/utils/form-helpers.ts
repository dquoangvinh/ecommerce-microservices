/**
 * Form Helper Utilities for Checkout
 *
 * Provides utilities for:
 * - Phone number formatting (Vietnam +84)
 * - Required/optional field markers
 * - Helpful error message generation
 * - Input validation helpers
 */

import { CHECKOUT_LABELS } from '@/lib/constants/checkout-labels';

// ============================================================================
// Phone Number Formatting (Vietnam)
// ============================================================================

/**
 * Format a phone number with Vietnam country code
 * Handles various input formats and normalizes to +84 xxx xxx xxx
 *
 * @example
 * formatVietnamesePhone('0912345678') // '+84 912 345 678'
 * formatVietnamesePhone('84912345678') // '+84 912 345 678'
 * formatVietnamesePhone('+84912345678') // '+84 912 345 678'
 */
export function formatVietnamesePhone(value: string): string {
  // Remove all non-digit characters except +
  const cleaned = value.replace(/[^\d+]/g, '');

  // Handle empty input
  if (!cleaned) return '';

  // Normalize to just digits (remove leading +84 or 84 or 0)
  let digits = cleaned;
  if (digits.startsWith('+84')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('84') && digits.length > 9) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // Limit to 9 digits (standard Vietnam mobile number without country code)
  digits = digits.slice(0, 9);

  // Format with spaces
  if (digits.length === 0) return '+84 ';
  if (digits.length <= 3) return `+84 ${digits}`;
  if (digits.length <= 6) return `+84 ${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `+84 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

/**
 * Parse a formatted phone number back to digits only
 *
 * @example
 * parseVietnamesePhone('+84 912 345 678') // '0912345678'
 */
export function parseVietnamesePhone(formatted: string): string {
  const cleaned = formatted.replace(/[^\d]/g, '');

  // If starts with 84, convert to 0
  if (cleaned.startsWith('84') && cleaned.length > 9) {
    return '0' + cleaned.slice(2);
  }

  // If doesn't start with 0, add it
  if (cleaned.length === 9 && !cleaned.startsWith('0')) {
    return '0' + cleaned;
  }

  return cleaned;
}

/**
 * Validate Vietnam phone number format
 * Returns true if valid, false otherwise
 */
export function isValidVietnamesePhone(value: string): boolean {
  const cleaned = value.replace(/[^\d]/g, '');

  // Accept formats:
  // - 10 digits starting with 0 (0912345678)
  // - 11 digits starting with 84 (84912345678)
  // - 9 digits (912345678 - will be prefixed)

  if (cleaned.length === 10 && cleaned.startsWith('0')) {
    return true;
  }
  if (cleaned.length === 11 && cleaned.startsWith('84')) {
    return true;
  }
  if (cleaned.length === 9) {
    return true;
  }

  return false;
}

/**
 * Phone input handler for controlled components
 * Use with onChange to auto-format as user types
 */
export function handlePhoneInput(
  value: string,
  onChange: (formatted: string) => void
): void {
  // If user is deleting, don't interfere
  if (value.length < 4) {
    onChange(value);
    return;
  }

  const formatted = formatVietnamesePhone(value);
  onChange(formatted);
}

// ============================================================================
// Field Markers (Required/Optional)
// ============================================================================

/**
 * Get the required field marker
 */
export function getRequiredMarker(): string {
  return '*';
}

/**
 * Get the optional field text
 */
export function getOptionalMarker(): string {
  return `(${CHECKOUT_LABELS.validation.optional})`;
}

/**
 * Create a label with required/optional indicator
 *
 * @example
 * createFieldLabel('Ho va ten', true) // 'Ho va ten *'
 * createFieldLabel('Ghi chu', false) // 'Ghi chu (Khong bat buoc)'
 */
export function createFieldLabel(label: string, required: boolean): string {
  if (required) {
    return `${label} ${getRequiredMarker()}`;
  }
  return `${label} ${getOptionalMarker()}`;
}

/**
 * Field configuration type for form fields
 */
export interface FieldConfig {
  name: string;
  label: string;
  placeholder?: string;
  required: boolean;
  hint?: string;
  errorMessages?: {
    required?: string;
    invalid?: string;
    tooLong?: string;
  };
}

// ============================================================================
// Error Message Generation
// ============================================================================

/**
 * Error message types
 */
export type ErrorType =
  | 'required'
  | 'invalid'
  | 'tooShort'
  | 'tooLong'
  | 'pattern'
  | 'custom';

/**
 * Generate a helpful, specific error message for form fields
 *
 * @example
 * generateErrorMessage('phone', 'invalid')
 * // 'So dien thoai khong hop le. Vi du: 0912345678 hoac +84912345678'
 */
export function generateErrorMessage(
  fieldName: string,
  errorType: ErrorType,
  options?: {
    minLength?: number;
    maxLength?: number;
    customMessage?: string;
  }
): string {
  const { minLength, maxLength, customMessage } = options || {};

  // Custom message takes precedence
  if (customMessage) {
    return customMessage;
  }

  // Field-specific error messages
  const fieldErrors: Record<string, Record<ErrorType, string>> = {
    fullName: {
      required: CHECKOUT_LABELS.validation.errors.fullNameRequired,
      invalid: 'Ho va ten chi duoc chua chu cai va khoang trang',
      tooShort: `Ho va ten phai co it nhat ${minLength || 2} ky tu`,
      tooLong: CHECKOUT_LABELS.validation.errors.fullNameTooLong,
      pattern: 'Ho va ten chi duoc chua chu cai va khoang trang',
      custom: '',
    },
    phone: {
      required: CHECKOUT_LABELS.validation.errors.phoneRequired,
      invalid: CHECKOUT_LABELS.validation.errors.phoneInvalid,
      tooShort: 'So dien thoai phai co 10-11 chu so',
      tooLong: 'So dien thoai khong duoc qua 15 chu so',
      pattern: CHECKOUT_LABELS.validation.errors.phoneInvalid,
      custom: '',
    },
    email: {
      required: CHECKOUT_LABELS.validation.errors.emailRequired,
      invalid: CHECKOUT_LABELS.validation.errors.emailInvalid,
      tooShort: 'Email phai co it nhat 5 ky tu',
      tooLong: 'Email khong duoc qua 255 ky tu',
      pattern: CHECKOUT_LABELS.validation.errors.emailInvalid,
      custom: '',
    },
    addressLine1: {
      required: CHECKOUT_LABELS.validation.errors.addressRequired,
      invalid: 'Dia chi khong hop le',
      tooShort: 'Dia chi phai co it nhat 5 ky tu',
      tooLong: CHECKOUT_LABELS.validation.errors.addressTooLong,
      pattern: 'Dia chi khong hop le',
      custom: '',
    },
    city: {
      required: CHECKOUT_LABELS.validation.errors.cityRequired,
      invalid: 'Tinh/Thanh pho khong hop le',
      tooShort: 'Tinh/Thanh pho phai co it nhat 2 ky tu',
      tooLong: 'Tinh/Thanh pho khong duoc qua 100 ky tu',
      pattern: 'Tinh/Thanh pho khong hop le',
      custom: '',
    },
    postalCode: {
      required: CHECKOUT_LABELS.validation.errors.postalCodeRequired,
      invalid: 'Ma buu chinh phai la 5 chu so',
      tooShort: 'Ma buu chinh phai co 5 chu so',
      tooLong: 'Ma buu chinh khong duoc qua 10 ky tu',
      pattern: 'Ma buu chinh phai la 5 chu so',
      custom: '',
    },
    country: {
      required: CHECKOUT_LABELS.validation.errors.countryRequired,
      invalid: 'Quoc gia khong hop le',
      tooShort: 'Quoc gia phai co it nhat 2 ky tu',
      tooLong: 'Quoc gia khong duoc qua 100 ky tu',
      pattern: 'Quoc gia khong hop le',
      custom: '',
    },
  };

  // Return field-specific message if available
  const fieldError = fieldErrors[fieldName];
  if (fieldError && fieldError[errorType]) {
    return fieldError[errorType];
  }

  // Fallback to generic messages
  const genericErrors: Record<ErrorType, string> = {
    required: 'Truong nay la bat buoc',
    invalid: 'Gia tri khong hop le',
    tooShort: minLength
      ? `Phai co it nhat ${minLength} ky tu`
      : 'Gia tri qua ngan',
    tooLong: maxLength
      ? `Khong duoc qua ${maxLength} ky tu`
      : 'Gia tri qua dai',
    pattern: 'Dinh dang khong hop le',
    custom: '',
  };

  return genericErrors[errorType];
}

// ============================================================================
// Input Masks and Formatters
// ============================================================================

/**
 * Format postal code (Vietnam: 5 digits)
 */
export function formatPostalCode(value: string): string {
  const cleaned = value.replace(/\D/g, '');
  return cleaned.slice(0, 6);
}

/**
 * Format name (capitalize first letter of each word)
 */
export function formatName(value: string): string {
  return value
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// ============================================================================
// Autofocus Helpers
// ============================================================================

/**
 * Find the first empty required field in a form and return its name
 *
 * @example
 * const firstEmpty = findFirstEmptyField(form, ['fullName', 'phone', 'email']);
 * if (firstEmpty) form.setFocus(firstEmpty);
 */
export function findFirstEmptyField<T extends Record<string, unknown>>(
  values: T,
  fieldNames: (keyof T)[]
): keyof T | null {
  for (const fieldName of fieldNames) {
    const value = values[fieldName];
    if (value === undefined || value === null || value === '') {
      return fieldName;
    }
  }
  return null;
}

/**
 * Get the order of fields for autofocus
 * Returns field names in the order they should receive focus
 */
export function getCheckoutFieldOrder(): string[] {
  return [
    'shippingAddress.fullName',
    'shippingAddress.phone',
    'shippingAddress.addressLine1',
    'shippingAddress.city',
    'shippingAddress.state',
    'shippingAddress.postalCode',
    'shippingAddress.country',
  ];
}

// ============================================================================
// Validation on Blur
// ============================================================================

/**
 * Create a blur handler that triggers field validation
 * Use with onBlur to validate fields when user leaves them
 */
export function createBlurValidator<T extends Record<string, unknown>>(
  trigger: (name: keyof T) => Promise<boolean>
) {
  return (fieldName: keyof T) => async () => {
    await trigger(fieldName);
  };
}

// ============================================================================
// Field Configuration Presets
// ============================================================================

/**
 * Pre-configured field settings for common checkout fields
 */
export const CHECKOUT_FIELD_CONFIGS: Record<string, FieldConfig> = {
  fullName: {
    name: 'fullName',
    label: CHECKOUT_LABELS.address.fullName,
    placeholder: CHECKOUT_LABELS.address.fullNamePlaceholder,
    required: true,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.fullNameRequired,
      tooLong: CHECKOUT_LABELS.validation.errors.fullNameTooLong,
    },
  },
  phone: {
    name: 'phone',
    label: CHECKOUT_LABELS.address.phone,
    placeholder: CHECKOUT_LABELS.address.phonePlaceholder,
    required: true,
    hint: CHECKOUT_LABELS.validation.hints.phone,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.phoneRequired,
      invalid: CHECKOUT_LABELS.validation.errors.phoneInvalid,
    },
  },
  email: {
    name: 'email',
    label: CHECKOUT_LABELS.contact.emailLabel,
    placeholder: CHECKOUT_LABELS.contact.emailPlaceholder,
    required: true,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.emailRequired,
      invalid: CHECKOUT_LABELS.validation.errors.emailInvalid,
    },
  },
  addressLine1: {
    name: 'addressLine1',
    label: CHECKOUT_LABELS.address.addressLine1,
    placeholder: CHECKOUT_LABELS.address.addressLine1Placeholder,
    required: true,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.addressRequired,
      tooLong: CHECKOUT_LABELS.validation.errors.addressTooLong,
    },
  },
  addressLine2: {
    name: 'addressLine2',
    label: CHECKOUT_LABELS.address.addressLine2,
    placeholder: CHECKOUT_LABELS.address.addressLine2Placeholder,
    required: false,
  },
  city: {
    name: 'city',
    label: CHECKOUT_LABELS.address.city,
    placeholder: CHECKOUT_LABELS.address.cityPlaceholder,
    required: true,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.cityRequired,
    },
  },
  district: {
    name: 'state',
    label: CHECKOUT_LABELS.address.district,
    placeholder: CHECKOUT_LABELS.address.districtPlaceholder,
    required: false,
  },
  postalCode: {
    name: 'postalCode',
    label: CHECKOUT_LABELS.address.postalCode,
    placeholder: CHECKOUT_LABELS.address.postalCodePlaceholder,
    required: true,
    hint: CHECKOUT_LABELS.validation.hints.postalCode,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.postalCodeRequired,
    },
  },
  country: {
    name: 'country',
    label: CHECKOUT_LABELS.address.country,
    placeholder: CHECKOUT_LABELS.address.countryPlaceholder,
    required: true,
    errorMessages: {
      required: CHECKOUT_LABELS.validation.errors.countryRequired,
    },
  },
};
