/**
 * Form Utility Functions
 *
 * Helper functions for handling common form operations
 * with React Hook Form.
 */

import { UseFormReturn, FieldValues, Path } from 'react-hook-form';

/**
 * Options for form reset after submission
 */
interface ResetAfterSubmitOptions<T extends FieldValues> {
  /** Default values to reset to (optional) */
  defaultValues?: Partial<T>;
  /** Fields to keep after reset (e.g., selected options) */
  keepFields?: Path<T>[];
  /** Whether to keep the dirty state (default: false) */
  keepDirty?: boolean;
  /** Whether to keep the error state (default: false) */
  keepErrors?: boolean;
  /** Callback after reset */
  onReset?: () => void;
}

/**
 * Reset form after successful submission.
 *
 * This function properly resets the form while optionally:
 * - Keeping certain fields (like a checkbox that should stay selected)
 * - Preserving dirty/error states
 * - Clearing persisted draft data
 *
 * @example
 * ```tsx
 * const onSubmit = async (data: FormData) => {
 *   await submitToApi(data);
 *
 *   // Simple reset to defaults
 *   resetAfterSubmit(form);
 *
 *   // Or with options
 *   resetAfterSubmit(form, {
 *     defaultValues: { category: 'general' },
 *     keepFields: ['rememberMe'],
 *     onReset: () => toast.success('Form submitted!'),
 *   });
 * };
 * ```
 */
export function resetAfterSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  options: ResetAfterSubmitOptions<T> = {}
) {
  const {
    defaultValues,
    keepFields = [],
    keepDirty = false,
    keepErrors = false,
    onReset,
  } = options;

  // Get current values for fields to keep
  const currentValues = form.getValues();
  const keptValues: Partial<T> = {};

  for (const field of keepFields) {
    const value = currentValues[field as keyof T];
    if (value !== undefined) {
      keptValues[field as keyof T] = value;
    }
  }

  // Merge default values with kept values
  const resetValues = {
    ...defaultValues,
    ...keptValues,
  } as T;

  // Reset form with options
  form.reset(resetValues, {
    keepDirty,
    keepErrors,
    keepIsSubmitted: false,
    keepTouched: false,
    keepIsValid: false,
    keepSubmitCount: false,
  });

  // Call callback
  onReset?.();
}

/**
 * Clear all form fields to empty/default values
 */
export function clearForm<T extends FieldValues>(
  form: UseFormReturn<T>,
  defaultValues?: Partial<T>
) {
  form.reset(defaultValues as T, {
    keepDirty: false,
    keepErrors: false,
    keepIsSubmitted: false,
    keepTouched: false,
    keepIsValid: false,
    keepSubmitCount: false,
  });
}

/**
 * Check if form has any changes from initial values
 */
export function hasFormChanges<T extends FieldValues>(
  form: UseFormReturn<T>
): boolean {
  return form.formState.isDirty;
}

/**
 * Get changed fields only
 */
export function getChangedFields<T extends FieldValues>(
  form: UseFormReturn<T>
): Partial<T> {
  const { dirtyFields } = form.formState;
  const values = form.getValues();
  const changedFields: Partial<T> = {};

  for (const key of Object.keys(dirtyFields)) {
    if (dirtyFields[key as keyof typeof dirtyFields]) {
      changedFields[key as keyof T] = values[key as keyof T];
    }
  }

  return changedFields;
}

/**
 * Submit handler wrapper that resets form on success
 *
 * @example
 * ```tsx
 * const onSubmit = withFormReset(
 *   form,
 *   async (data) => {
 *     await api.submit(data);
 *   },
 *   {
 *     onReset: () => toast.success('Submitted!'),
 *   }
 * );
 *
 * <form onSubmit={form.handleSubmit(onSubmit)} />
 * ```
 */
export function withFormReset<T extends FieldValues>(
  form: UseFormReturn<T>,
  submitFn: (data: T) => Promise<void>,
  options: ResetAfterSubmitOptions<T> = {}
) {
  return async (data: T) => {
    await submitFn(data);
    resetAfterSubmit(form, options);
  };
}

/**
 * Focus on first error field
 * Useful after form validation fails
 */
export function focusFirstError<T extends FieldValues>(
  form: UseFormReturn<T>
) {
  const { errors } = form.formState;
  const firstErrorKey = Object.keys(errors)[0] as Path<T>;

  if (firstErrorKey) {
    form.setFocus(firstErrorKey);
  }
}

/**
 * Scroll to first error field
 * Useful for long forms
 */
export function scrollToFirstError<T extends FieldValues>(
  form: UseFormReturn<T>,
  options: ScrollIntoViewOptions = { behavior: 'smooth', block: 'center' }
) {
  const { errors } = form.formState;
  const firstErrorKey = Object.keys(errors)[0];

  if (firstErrorKey) {
    const element = document.querySelector(`[name="${firstErrorKey}"]`);
    element?.scrollIntoView(options);
  }
}

/**
 * Create a confirmation before leaving page with unsaved changes
 *
 * @example
 * ```tsx
 * useEffect(() => {
 *   const cleanup = preventUnsavedChangesLeave(form, 'Bạn có thay đổi chưa lưu!');
 *   return cleanup;
 * }, [form.formState.isDirty]);
 * ```
 */
export function preventUnsavedChangesLeave<T extends FieldValues>(
  form: UseFormReturn<T>,
  message: string = 'Bạn có thay đổi chưa lưu. Bạn có chắc muốn rời đi?'
): () => void {
  const handleBeforeUnload = (e: BeforeUnloadEvent) => {
    if (form.formState.isDirty) {
      e.preventDefault();
      e.returnValue = message;
      return message;
    }
  };

  window.addEventListener('beforeunload', handleBeforeUnload);

  return () => {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  };
}
