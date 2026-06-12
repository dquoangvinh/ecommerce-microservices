'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Form Accessibility Components
 *
 * Provides accessible form patterns following WCAG 2.2 guidelines.
 *
 * WCAG 1.3.1: Info and Relationships (Level A)
 * WCAG 1.3.5: Identify Input Purpose (Level AA)
 * WCAG 3.3.1: Error Identification (Level A)
 * WCAG 3.3.2: Labels or Instructions (Level A)
 * WCAG 3.3.3: Error Suggestion (Level AA)
 * WCAG 4.1.3: Status Messages (Level AA)
 *
 * @see https://www.w3.org/WAI/tutorials/forms/
 */

/**
 * Form Field Context
 */
interface FormFieldContextValue {
  id: string;
  name: string;
  error?: string;
  description?: string;
  required?: boolean;
  disabled?: boolean;
}

const FormFieldContext = React.createContext<FormFieldContextValue | null>(null);

export function useFormFieldContext() {
  const context = React.useContext(FormFieldContext);
  if (!context) {
    throw new Error('useFormFieldContext must be used within a FormField');
  }
  return context;
}

/**
 * Form Field Wrapper
 *
 * Provides context for accessible form field components.
 */
interface FormFieldProps {
  /** Unique identifier for the field */
  id?: string;
  /** Field name */
  name: string;
  /** Error message */
  error?: string;
  /** Help text / description */
  description?: string;
  /** Whether the field is required */
  required?: boolean;
  /** Whether the field is disabled */
  disabled?: boolean;
  /** Children */
  children: React.ReactNode;
  /** Additional class names */
  className?: string;
}

export function FormField({
  id,
  name,
  error,
  description,
  required = false,
  disabled = false,
  children,
  className,
}: FormFieldProps) {
  const fieldId = id || `field-${name}`;

  return (
    <FormFieldContext.Provider
      value={{ id: fieldId, name, error, description, required, disabled }}
    >
      <div
        className={cn('space-y-2', className)}
        data-field-name={name}
        data-field-error={!!error}
      >
        {children}
      </div>
    </FormFieldContext.Provider>
  );
}

/**
 * Form Label
 *
 * Accessible label that's properly associated with its input.
 */
interface FormLabelProps {
  /** Children */
  children: React.ReactNode;
  /** Additional class names */
  className?: string;
  /** Whether to show required indicator */
  showRequired?: boolean;
}

export function FormLabel({
  children,
  className,
  showRequired = true,
}: FormLabelProps) {
  const { id, required, disabled } = useFormFieldContext();

  return (
    <label
      htmlFor={id}
      className={cn(
        'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        disabled && 'opacity-70 cursor-not-allowed',
        className
      )}
    >
      {children}
      {required && showRequired && (
        <span className="text-destructive ml-1" aria-hidden="true">
          *
        </span>
      )}
      {required && <span className="sr-only">(bắt buộc)</span>}
    </label>
  );
}

/**
 * Form Description
 *
 * Help text that's properly associated with the input via aria-describedby.
 */
interface FormDescriptionProps {
  /** Children */
  children: React.ReactNode;
  /** Additional class names */
  className?: string;
}

export function FormDescription({ children, className }: FormDescriptionProps) {
  const { id } = useFormFieldContext();

  return (
    <p
      id={`${id}-description`}
      className={cn('text-sm text-muted-foreground', className)}
    >
      {children}
    </p>
  );
}

/**
 * Form Error Message
 *
 * Error message that's properly associated with the input and announced.
 */
interface FormErrorProps {
  /** Children (optional, uses context error if not provided) */
  children?: React.ReactNode;
  /** Additional class names */
  className?: string;
}

export function FormError({ children, className }: FormErrorProps) {
  const { id, error } = useFormFieldContext();
  const message = children || error;

  if (!message) return null;

  return (
    <p
      id={`${id}-error`}
      role="alert"
      aria-live="polite"
      className={cn('text-sm font-medium text-destructive', className)}
    >
      {message}
    </p>
  );
}

/**
 * Hook to get ARIA attributes for form inputs
 */
export function useFormInputProps() {
  const { id, name, error, description, required, disabled } = useFormFieldContext();

  const describedByParts: string[] = [];
  if (description) describedByParts.push(`${id}-description`);
  if (error) describedByParts.push(`${id}-error`);

  return {
    id,
    name,
    required,
    disabled,
    'aria-required': required,
    'aria-invalid': !!error,
    'aria-describedby': describedByParts.length > 0 ? describedByParts.join(' ') : undefined,
  };
}

/**
 * Accessible Input Component
 */
interface AccessibleInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'name'> {
  /** Additional class names */
  className?: string;
}

export const AccessibleInput = React.forwardRef<HTMLInputElement, AccessibleInputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    const fieldProps = useFormInputProps();

    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
          'file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
          'placeholder:text-muted-foreground',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          'disabled:cursor-not-allowed disabled:opacity-50',
          fieldProps['aria-invalid'] && 'border-destructive focus-visible:ring-destructive',
          className
        )}
        {...fieldProps}
        {...props}
      />
    );
  }
);
AccessibleInput.displayName = 'AccessibleInput';

/**
 * Accessible Textarea Component
 */
interface AccessibleTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'name'> {
  /** Additional class names */
  className?: string;
}

export const AccessibleTextarea = React.forwardRef<HTMLTextAreaElement, AccessibleTextareaProps>(
  ({ className, ...props }, ref) => {
    const fieldProps = useFormInputProps();

    return (
      <textarea
        ref={ref}
        className={cn(
          'flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
          'placeholder:text-muted-foreground',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          'disabled:cursor-not-allowed disabled:opacity-50',
          fieldProps['aria-invalid'] && 'border-destructive focus-visible:ring-destructive',
          className
        )}
        {...fieldProps}
        {...props}
      />
    );
  }
);
AccessibleTextarea.displayName = 'AccessibleTextarea';

/**
 * Accessible Select Component
 */
interface AccessibleSelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'name'> {
  /** Children (options) */
  children: React.ReactNode;
  /** Additional class names */
  className?: string;
}

export const AccessibleSelect = React.forwardRef<HTMLSelectElement, AccessibleSelectProps>(
  ({ className, children, ...props }, ref) => {
    const fieldProps = useFormInputProps();

    return (
      <select
        ref={ref}
        className={cn(
          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          'disabled:cursor-not-allowed disabled:opacity-50',
          fieldProps['aria-invalid'] && 'border-destructive focus-visible:ring-destructive',
          className
        )}
        {...fieldProps}
        {...props}
      >
        {children}
      </select>
    );
  }
);
AccessibleSelect.displayName = 'AccessibleSelect';

/**
 * Form Fieldset
 *
 * Groups related form controls with a legend.
 */
interface FormFieldsetProps {
  /** Legend text */
  legend: string;
  /** Whether the legend should be visually hidden */
  legendHidden?: boolean;
  /** Children */
  children: React.ReactNode;
  /** Additional class names */
  className?: string;
}

export function FormFieldset({
  legend,
  legendHidden = false,
  children,
  className,
}: FormFieldsetProps) {
  return (
    <fieldset className={cn('space-y-4', className)}>
      <legend
        className={cn(
          'text-base font-semibold',
          legendHidden && 'sr-only'
        )}
      >
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

/**
 * Form Error Summary
 *
 * Displays a summary of all form errors at the top of the form.
 * Helps users quickly identify and navigate to errors.
 */
interface FormErrorSummaryProps {
  /** Errors as object with field names as keys */
  errors: Record<string, string | undefined>;
  /** Heading text */
  heading?: string;
  /** Additional class names */
  className?: string;
}

export function FormErrorSummary({
  errors,
  heading = 'Vui lòng sửa các lỗi sau:',
  className,
}: FormErrorSummaryProps) {
  const errorEntries = Object.entries(errors).filter(([, error]) => !!error);

  if (errorEntries.length === 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'rounded-md border border-destructive/50 bg-destructive/10 p-4',
        className
      )}
    >
      <h2 className="text-sm font-semibold text-destructive mb-2">
        {heading}
      </h2>
      <ul className="list-disc list-inside space-y-1">
        {errorEntries.map(([field, error]) => (
          <li key={field}>
            <a
              href={`#field-${field}`}
              className="text-sm text-destructive underline hover:no-underline"
              onClick={(e) => {
                e.preventDefault();
                const input = document.getElementById(`field-${field}`);
                input?.focus();
              }}
            >
              {error}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Form Success Message
 *
 * Announces successful form submission.
 */
interface FormSuccessProps {
  /** Success message */
  message: string;
  /** Additional class names */
  className?: string;
}

export function FormSuccess({ message, className }: FormSuccessProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-md border border-green-500/50 bg-green-500/10 p-4',
        className
      )}
    >
      <p className="text-sm font-medium text-green-700 dark:text-green-400">
        {message}
      </p>
    </div>
  );
}

/**
 * Common autocomplete values for forms
 * @see https://www.w3.org/TR/WCAG21/#input-purposes
 */
export const AutocompleteValues = {
  // Name
  name: 'name',
  honorificPrefix: 'honorific-prefix',
  givenName: 'given-name',
  additionalName: 'additional-name',
  familyName: 'family-name',
  honorificSuffix: 'honorific-suffix',
  nickname: 'nickname',

  // Contact
  email: 'email',
  username: 'username',
  newPassword: 'new-password',
  currentPassword: 'current-password',
  oneTimeCode: 'one-time-code',
  tel: 'tel',
  telCountryCode: 'tel-country-code',
  telNational: 'tel-national',

  // Address
  streetAddress: 'street-address',
  addressLine1: 'address-line1',
  addressLine2: 'address-line2',
  addressLine3: 'address-line3',
  addressLevel1: 'address-level1', // State/Province
  addressLevel2: 'address-level2', // City
  addressLevel3: 'address-level3', // Town
  addressLevel4: 'address-level4', // Neighborhood
  country: 'country',
  countryName: 'country-name',
  postalCode: 'postal-code',

  // Payment
  ccName: 'cc-name',
  ccGivenName: 'cc-given-name',
  ccFamilyName: 'cc-family-name',
  ccNumber: 'cc-number',
  ccExp: 'cc-exp',
  ccExpMonth: 'cc-exp-month',
  ccExpYear: 'cc-exp-year',
  ccCsc: 'cc-csc',
  ccType: 'cc-type',

  // Organization
  organization: 'organization',
  organizationTitle: 'organization-title',

  // Other
  language: 'language',
  bday: 'bday',
  bdayDay: 'bday-day',
  bdayMonth: 'bday-month',
  bdayYear: 'bday-year',
  sex: 'sex',
  url: 'url',
  photo: 'photo',
} as const;

/**
 * Character Counter Component
 *
 * Shows remaining characters for text inputs.
 */
interface CharacterCounterProps {
  /** Current character count */
  current: number;
  /** Maximum characters allowed */
  max: number;
  /** Additional class names */
  className?: string;
}

export function CharacterCounter({ current, max, className }: CharacterCounterProps) {
  const remaining = max - current;
  const isNearLimit = remaining <= 20;
  const isOverLimit = remaining < 0;

  return (
    <span
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        'text-xs',
        isOverLimit
          ? 'text-destructive font-medium'
          : isNearLimit
            ? 'text-yellow-600 dark:text-yellow-400'
            : 'text-muted-foreground',
        className
      )}
    >
      {current}/{max}
      <span className="sr-only">
        {isOverLimit
          ? `Vượt quá ${Math.abs(remaining)} ký tự`
          : `Còn lại ${remaining} ký tự`}
      </span>
    </span>
  );
}

/**
 * Password Strength Indicator
 */
interface PasswordStrengthProps {
  /** Password value */
  password: string;
  /** Additional class names */
  className?: string;
}

function calculatePasswordStrength(password: string): {
  score: number;
  label: string;
} {
  let score = 0;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;

  const labels = ['Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
  const index = Math.min(Math.floor(score / 1.5), labels.length - 1);

  return { score, label: labels[index] };
}

export function PasswordStrength({ password, className }: PasswordStrengthProps) {
  const { score, label } = calculatePasswordStrength(password);
  const percentage = Math.min((score / 6) * 100, 100);

  const getColor = () => {
    if (percentage < 25) return 'bg-destructive';
    if (percentage < 50) return 'bg-orange-500';
    if (percentage < 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  if (!password) return null;

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">Độ mạnh mật khẩu</span>
        <span
          aria-live="polite"
          className={cn(
            percentage < 50 ? 'text-destructive' : 'text-green-600 dark:text-green-400'
          )}
        >
          {label}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Độ mạnh mật khẩu: ${label}`}
        className="h-1 w-full bg-secondary rounded-full overflow-hidden"
      >
        <div
          className={cn('h-full transition-all duration-300', getColor())}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
