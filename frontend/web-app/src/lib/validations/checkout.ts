import { z } from 'zod';

export const addressSchema = z.object({
  fullName: z
    .string()
    .min(1, 'Full name is required')
    .max(100, 'Full name must be less than 100 characters'),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^[0-9+\-\s()]+$/, 'Invalid phone number format'),
  addressLine1: z
    .string()
    .min(1, 'Address is required')
    .max(200, 'Address must be less than 200 characters'),
  addressLine2: z
    .string()
    .max(200, 'Address line 2 must be less than 200 characters')
    .optional(),
  city: z
    .string()
    .min(1, 'City is required')
    .max(100, 'City must be less than 100 characters'),
  state: z
    .string()
    .max(100, 'State must be less than 100 characters')
    .optional(),
  postalCode: z
    .string()
    .max(20, 'Postal code must be less than 20 characters')
    .optional()
    .default(''),
  country: z
    .string()
    .max(100, 'Country must be less than 100 characters')
    .optional()
    .default('Vietnam'),
});

// Base checkout schema (for authenticated users)
export const checkoutSchema = z.object({
  shippingAddress: addressSchema,
  paymentMethod: z.enum(['VNPAY', 'MOMO', 'BANK_TRANSFER', 'COD'], {
    message: 'Please select a payment method',
  }),
  notes: z
    .string()
    .max(500, 'Notes must be less than 500 characters')
    .optional(),
});

export type AddressInput = z.infer<typeof addressSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
