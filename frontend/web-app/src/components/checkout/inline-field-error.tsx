'use client';

/**
 * Inline Field Error Components
 *
 * Animated error/warning/info messages that appear below form fields
 * Supports animated entrance/exit, different severity levels, and lists of errors
 */

import { forwardRef } from 'react';
import { motion, AnimatePresence, type Variants } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Info,
  XCircle,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DURATIONS, EASINGS, SPRINGS } from '@/lib/animations';

// =============================================================================
// TYPES
// =============================================================================

export type FieldErrorSeverity = 'error' | 'warning' | 'info' | 'success';

export interface FieldError {
  /** Unique key for the error */
  id?: string;
  /** Error message */
  message: string;
  /** Severity level */
  severity?: FieldErrorSeverity;
  /** Suggestion to fix the error */
  suggestion?: string;
}

export interface InlineFieldErrorProps {
  /** Error message or FieldError object */
  error?: string | FieldError | null;
  /** Severity level (default: 'error') */
  severity?: FieldErrorSeverity;
  /** Show icon (default: true) */
  showIcon?: boolean;
  /** Show suggestion if available (default: true) */
  showSuggestion?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** ID for accessibility */
  id?: string;
  /** Custom icon */
  icon?: React.ReactNode;
  /** Disable animation */
  disableAnimation?: boolean;
}

export interface FieldErrorListProps {
  /** List of errors */
  errors: (string | FieldError)[];
  /** Default severity for string errors */
  defaultSeverity?: FieldErrorSeverity;
  /** Show icons */
  showIcons?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Maximum number of errors to show */
  maxErrors?: number;
  /** Disable animation */
  disableAnimation?: boolean;
}

// =============================================================================
// ANIMATION VARIANTS
// =============================================================================

const errorVariants: Variants = {
  hidden: {
    opacity: 0,
    height: 0,
    y: -8,
  },
  visible: {
    opacity: 1,
    height: 'auto',
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
      height: {
        duration: DURATIONS.fast,
      },
    },
  },
  exit: {
    opacity: 0,
    height: 0,
    y: -4,
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.easeIn,
      height: {
        duration: DURATIONS.fast,
        delay: DURATIONS.instant,
      },
    },
  },
};

const iconVariants: Variants = {
  hidden: {
    scale: 0,
    rotate: -45,
  },
  visible: {
    scale: 1,
    rotate: 0,
    transition: SPRINGS.stiff,
  },
  exit: {
    scale: 0,
    rotate: 45,
    transition: {
      duration: DURATIONS.instant,
    },
  },
};

const listContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      staggerChildren: 0.02,
      staggerDirection: -1,
    },
  },
};

const listItemVariants: Variants = {
  hidden: {
    opacity: 0,
    x: -10,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    opacity: 0,
    x: -10,
    transition: {
      duration: DURATIONS.instant,
    },
  },
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Get icon component for severity level
 */
function getIconForSeverity(severity: FieldErrorSeverity): React.ElementType {
  switch (severity) {
    case 'error':
      return XCircle;
    case 'warning':
      return AlertTriangle;
    case 'info':
      return Info;
    case 'success':
      return CheckCircle2;
    default:
      return AlertCircle;
  }
}

/**
 * Get CSS classes for severity level
 */
function getSeverityClasses(severity: FieldErrorSeverity): {
  container: string;
  icon: string;
  text: string;
  suggestion: string;
} {
  switch (severity) {
    case 'error':
      return {
        container: 'text-destructive',
        icon: 'text-destructive',
        text: 'text-destructive',
        suggestion: 'text-destructive/80',
      };
    case 'warning':
      return {
        container: 'text-amber-600 dark:text-amber-500',
        icon: 'text-amber-600 dark:text-amber-500',
        text: 'text-amber-700 dark:text-amber-400',
        suggestion: 'text-amber-600/80 dark:text-amber-500/80',
      };
    case 'info':
      return {
        container: 'text-blue-600 dark:text-blue-500',
        icon: 'text-blue-600 dark:text-blue-500',
        text: 'text-blue-700 dark:text-blue-400',
        suggestion: 'text-blue-600/80 dark:text-blue-500/80',
      };
    case 'success':
      return {
        container: 'text-green-600 dark:text-green-500',
        icon: 'text-green-600 dark:text-green-500',
        text: 'text-green-700 dark:text-green-400',
        suggestion: 'text-green-600/80 dark:text-green-500/80',
      };
    default:
      return {
        container: 'text-muted-foreground',
        icon: 'text-muted-foreground',
        text: 'text-muted-foreground',
        suggestion: 'text-muted-foreground/80',
      };
  }
}

/**
 * Normalize error to FieldError object
 */
function normalizeError(
  error: string | FieldError,
  defaultSeverity: FieldErrorSeverity = 'error'
): FieldError {
  if (typeof error === 'string') {
    return {
      id: error,
      message: error,
      severity: defaultSeverity,
    };
  }
  return {
    ...error,
    id: error.id || error.message,
    severity: error.severity || defaultSeverity,
  };
}

// =============================================================================
// INLINE FIELD ERROR COMPONENT
// =============================================================================

/**
 * Inline Field Error
 *
 * Displays an animated error/warning/info message below a form field
 *
 * @example
 * ```tsx
 * <Input {...field} />
 * <InlineFieldError error={fieldState.error?.message} />
 * ```
 *
 * @example
 * ```tsx
 * <InlineFieldError
 *   error={{
 *     message: "Email khong hop le",
 *     suggestion: "Vui long nhap email dung dinh dang",
 *     severity: "error"
 *   }}
 * />
 * ```
 */
export const InlineFieldError = forwardRef<HTMLDivElement, InlineFieldErrorProps>(
  function InlineFieldError(
    {
      error,
      severity = 'error',
      showIcon = true,
      showSuggestion = true,
      className,
      id,
      icon,
      disableAnimation = false,
    },
    ref
  ) {
    // Normalize error
    const normalizedError = error
      ? normalizeError(error, severity)
      : null;

    const currentSeverity = normalizedError?.severity || severity;
    const classes = getSeverityClasses(currentSeverity);
    const IconComponent = getIconForSeverity(currentSeverity);

    const content = normalizedError ? (
      <div
        ref={ref}
        id={id}
        role="alert"
        aria-live="polite"
        className={cn(
          'flex items-start gap-1.5 pt-1.5 text-sm',
          classes.container,
          className
        )}
      >
        {showIcon && (
          <motion.span
            variants={disableAnimation ? undefined : iconVariants}
            initial={disableAnimation ? undefined : 'hidden'}
            animate={disableAnimation ? undefined : 'visible'}
            exit={disableAnimation ? undefined : 'exit'}
            className="shrink-0 mt-0.5"
          >
            {icon || <IconComponent className={cn('h-4 w-4', classes.icon)} />}
          </motion.span>
        )}
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm leading-tight', classes.text)}>
            {normalizedError.message}
          </p>
          {showSuggestion && normalizedError.suggestion && (
            <p className={cn('text-xs mt-0.5 leading-tight', classes.suggestion)}>
              {normalizedError.suggestion}
            </p>
          )}
        </div>
      </div>
    ) : null;

    if (disableAnimation) {
      return content;
    }

    return (
      <AnimatePresence mode="wait">
        {normalizedError && (
          <motion.div
            key={normalizedError.id || 'error'}
            variants={errorVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="overflow-hidden"
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    );
  }
);

// =============================================================================
// FIELD ERROR LIST COMPONENT
// =============================================================================

/**
 * Field Error List
 *
 * Displays a list of errors with staggered animation
 *
 * @example
 * ```tsx
 * <FieldErrorList
 *   errors={[
 *     "Mat khau phai co it nhat 8 ky tu",
 *     "Mat khau phai chua chu hoa",
 *     { message: "Mat khau phai chua so", severity: "warning" }
 *   ]}
 * />
 * ```
 */
export function FieldErrorList({
  errors,
  defaultSeverity = 'error',
  showIcons = true,
  className,
  maxErrors = 5,
  disableAnimation = false,
}: FieldErrorListProps) {
  // Normalize and limit errors
  const normalizedErrors = errors
    .slice(0, maxErrors)
    .map((error) => normalizeError(error, defaultSeverity));

  const hasMore = errors.length > maxErrors;

  if (normalizedErrors.length === 0) {
    return null;
  }

  const content = (
    <ul
      role="alert"
      aria-live="polite"
      className={cn('space-y-1 pt-1.5', className)}
    >
      {normalizedErrors.map((error, index) => {
        const classes = getSeverityClasses(error.severity || defaultSeverity);
        const IconComponent = getIconForSeverity(error.severity || defaultSeverity);

        const item = (
          <li
            key={error.id || index}
            className={cn(
              'flex items-start gap-1.5 text-sm',
              classes.container
            )}
          >
            {showIcons && (
              <motion.span
                variants={disableAnimation ? undefined : iconVariants}
                className="shrink-0 mt-0.5"
              >
                <IconComponent className={cn('h-3.5 w-3.5', classes.icon)} />
              </motion.span>
            )}
            <div className="flex-1 min-w-0">
              <span className={cn('text-sm leading-tight', classes.text)}>
                {error.message}
              </span>
              {error.suggestion && (
                <span className={cn('text-xs ml-1', classes.suggestion)}>
                  - {error.suggestion}
                </span>
              )}
            </div>
          </li>
        );

        if (disableAnimation) {
          return item;
        }

        return (
          <motion.li
            key={error.id || index}
            variants={listItemVariants}
            className={cn(
              'flex items-start gap-1.5 text-sm',
              classes.container
            )}
          >
            {showIcons && (
              <motion.span
                variants={iconVariants}
                className="shrink-0 mt-0.5"
              >
                <IconComponent className={cn('h-3.5 w-3.5', classes.icon)} />
              </motion.span>
            )}
            <div className="flex-1 min-w-0">
              <span className={cn('text-sm leading-tight', classes.text)}>
                {error.message}
              </span>
              {error.suggestion && (
                <span className={cn('text-xs ml-1', classes.suggestion)}>
                  - {error.suggestion}
                </span>
              )}
            </div>
          </motion.li>
        );
      })}
      {hasMore && (
        <li className="text-xs text-muted-foreground pl-5">
          +{errors.length - maxErrors} loi khac
        </li>
      )}
    </ul>
  );

  if (disableAnimation) {
    return content;
  }

  return (
    <AnimatePresence mode="wait">
      {normalizedErrors.length > 0 && (
        <motion.div
          variants={listContainerVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {content}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =============================================================================
// COMPACT ERROR MESSAGE
// =============================================================================

export interface CompactErrorProps {
  /** Error message */
  message?: string | null;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Compact inline error without animation
 * Use for simple form validation messages
 */
export function CompactError({ message, className }: CompactErrorProps) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className={cn(
        'text-sm text-destructive flex items-center gap-1 pt-1',
        className
      )}
    >
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

// =============================================================================
// ERROR SHAKE WRAPPER
// =============================================================================

export interface ErrorShakeProps {
  /** Whether to trigger shake animation */
  shake?: boolean;
  /** Children to wrap */
  children: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Callback when shake animation ends */
  onShakeEnd?: () => void;
}

const shakeVariants: Variants = {
  idle: { x: 0 },
  shake: {
    x: [0, -8, 8, -6, 6, -4, 4, -2, 2, 0],
    transition: {
      duration: 0.5,
      ease: 'easeInOut',
    },
  },
};

/**
 * Wrapper that adds shake animation on error
 *
 * @example
 * ```tsx
 * <ErrorShake shake={hasError}>
 *   <Input {...field} />
 * </ErrorShake>
 * ```
 */
export function ErrorShake({
  shake = false,
  children,
  className,
  onShakeEnd,
}: ErrorShakeProps) {
  return (
    <motion.div
      variants={shakeVariants}
      animate={shake ? 'shake' : 'idle'}
      onAnimationComplete={() => {
        if (shake) {
          onShakeEnd?.();
        }
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// =============================================================================
// EXPORTS
// =============================================================================

export type {
  FieldErrorSeverity as ErrorSeverity,
  FieldError as InlineError,
};
