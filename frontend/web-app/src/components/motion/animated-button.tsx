'use client';

import { motion, useReducedMotion } from 'motion/react';
import { forwardRef, type ReactNode, type MouseEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS, DURATIONS } from '@/lib/animations';
import { buttonInteraction, buttonSubtle } from '@/lib/motion-variants';

type ButtonVariant = 'default' | 'subtle' | 'bounce' | 'none';

interface AnimatedButtonProps {
  children: ReactNode;
  className?: string;
  /**
   * Animation variant
   * - default: Standard scale on hover/tap
   * - subtle: Smaller scale for less prominent buttons
   * - bounce: Bouncy spring effect
   * - none: No animation (use for accessibility override)
   * @default 'default'
   */
  variant?: ButtonVariant;
  /**
   * Loading state - shows spinner and disables interaction
   */
  loading?: boolean;
  /**
   * Left icon/element
   */
  leftIcon?: ReactNode;
  /**
   * Right icon/element
   */
  rightIcon?: ReactNode;
  /**
   * Disabled state
   */
  disabled?: boolean;
  /**
   * Button type
   */
  type?: 'button' | 'submit' | 'reset';
  /**
   * Click handler
   */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Keyboard handler
   */
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void;
  /**
   * Aria label
   */
  'aria-label'?: string;
}

const variants = {
  default: buttonInteraction,
  subtle: buttonSubtle,
  bounce: {
    rest: { scale: 1 },
    hover: {
      scale: 1.05,
      transition: SPRINGS.bouncy,
    },
    tap: {
      scale: 0.9,
      transition: { duration: DURATIONS.instant },
    },
  },
  none: {
    rest: {},
    hover: {},
    tap: {},
  },
};

/**
 * AnimatedButton - Button with hover and tap animations
 *
 * Wraps any button with smooth motion animations.
 * Automatically respects reduced motion preference.
 *
 * @example
 * ```tsx
 * // Basic usage
 * <AnimatedButton onClick={handleClick}>
 *   Click me
 * </AnimatedButton>
 *
 * // With loading state
 * <AnimatedButton loading={isSubmitting}>
 *   Submit
 * </AnimatedButton>
 *
 * // Subtle animation
 * <AnimatedButton variant="subtle">
 *   Secondary action
 * </AnimatedButton>
 *
 * // With icons
 * <AnimatedButton leftIcon={<ShoppingCart />}>
 *   Add to Cart
 * </AnimatedButton>
 * ```
 */
export const AnimatedButton = forwardRef<HTMLButtonElement, AnimatedButtonProps>(
  function AnimatedButton(
    {
      children,
      className,
      variant = 'default',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      type = 'button',
      onClick,
      onKeyDown,
      'aria-label': ariaLabel,
    },
    ref
  ) {
    const prefersReducedMotion = useReducedMotion();
    const isDisabled = disabled || loading;

    // Skip animation if user prefers reduced motion or button is disabled
    if (prefersReducedMotion || isDisabled || variant === 'none') {
      return (
        <button
          ref={ref}
          type={type}
          className={cn('inline-flex items-center justify-center gap-2', className)}
          disabled={isDisabled}
          onClick={onClick}
          onKeyDown={onKeyDown}
          aria-label={ariaLabel}
        >
          {loading && <LoadingSpinner />}
          {!loading && leftIcon}
          {children}
          {!loading && rightIcon}
        </button>
      );
    }

    return (
      <motion.button
        ref={ref}
        type={type}
        className={cn('inline-flex items-center justify-center gap-2', className)}
        disabled={isDisabled}
        initial="rest"
        whileHover="hover"
        whileTap="tap"
        variants={variants[variant]}
        onClick={onClick}
        onKeyDown={onKeyDown}
        aria-label={ariaLabel}
      >
        {loading && <LoadingSpinner />}
        {!loading && leftIcon}
        {children}
        {!loading && rightIcon}
      </motion.button>
    );
  }
);

/**
 * LoadingSpinner - Animated spinner for loading states
 */
function LoadingSpinner() {
  return (
    <motion.svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      animate={{ rotate: 360 }}
      transition={{
        duration: 1,
        repeat: Infinity,
        ease: 'linear',
      }}
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </motion.svg>
  );
}

/**
 * AnimatedIconButton - Icon-only button with animation
 *
 * @example
 * ```tsx
 * <AnimatedIconButton onClick={handleFavorite} aria-label="Add to favorites">
 *   <Heart />
 * </AnimatedIconButton>
 * ```
 */
interface AnimatedIconButtonProps {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  /**
   * Enable rotation on hover
   */
  rotate?: boolean;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  'aria-label'?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const AnimatedIconButton = forwardRef<
  HTMLButtonElement,
  AnimatedIconButtonProps
>(function AnimatedIconButton(
  { children, className, disabled, rotate = false, onClick, 'aria-label': ariaLabel, type = 'button' },
  ref
) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion || disabled) {
    return (
      <button
        ref={ref}
        type={type}
        className={cn('inline-flex items-center justify-center', className)}
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </button>
    );
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      className={cn('inline-flex items-center justify-center', className)}
      disabled={disabled}
      initial="rest"
      whileHover="hover"
      whileTap="tap"
      variants={{
        rest: { scale: 1, rotate: 0 },
        hover: {
          scale: 1.1,
          rotate: rotate ? 15 : 0,
          transition: SPRINGS.stiff,
        },
        tap: {
          scale: 0.9,
          transition: { duration: DURATIONS.instant },
        },
      }}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {children}
    </motion.button>
  );
});

/**
 * FloatingActionButton - FAB with entrance and interaction animations
 *
 * @example
 * ```tsx
 * <FloatingActionButton onClick={scrollToTop}>
 *   <ArrowUp />
 * </FloatingActionButton>
 * ```
 */
interface FloatingActionButtonProps {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  /**
   * Show/hide the FAB with animation
   */
  show?: boolean;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  'aria-label'?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const FloatingActionButton = forwardRef<
  HTMLButtonElement,
  FloatingActionButtonProps
>(function FloatingActionButton(
  { children, className, show = true, disabled, onClick, 'aria-label': ariaLabel, type = 'button' },
  ref
) {
  const prefersReducedMotion = useReducedMotion();

  if (!show) return null;

  if (prefersReducedMotion) {
    return (
      <button
        ref={ref}
        type={type}
        className={cn('inline-flex items-center justify-center', className)}
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </button>
    );
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      className={cn('inline-flex items-center justify-center', className)}
      disabled={disabled}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0 }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      transition={SPRINGS.bouncy}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {children}
    </motion.button>
  );
});

/**
 * PulseButton - Button with pulsing effect to draw attention
 *
 * @example
 * ```tsx
 * <PulseButton onClick={handleCTA}>
 *   Start Free Trial
 * </PulseButton>
 * ```
 */
interface PulseButtonProps {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  /**
   * Enable continuous pulse animation
   * @default true
   */
  pulse?: boolean;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  'aria-label'?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const PulseButton = forwardRef<HTMLButtonElement, PulseButtonProps>(
  function PulseButton(
    { children, className, pulse = true, disabled, onClick, 'aria-label': ariaLabel, type = 'button' },
    ref
  ) {
    const prefersReducedMotion = useReducedMotion();

    if (prefersReducedMotion || disabled) {
      return (
        <button
          ref={ref}
          type={type}
          className={cn('inline-flex items-center justify-center', className)}
          disabled={disabled}
          onClick={onClick}
          aria-label={ariaLabel}
        >
          {children}
        </button>
      );
    }

    return (
      <motion.button
        ref={ref}
        type={type}
        className={cn('inline-flex items-center justify-center', className)}
        disabled={disabled}
        initial="rest"
        whileHover="hover"
        whileTap="tap"
        animate={pulse ? 'pulse' : 'rest'}
        variants={{
          rest: { scale: 1 },
          hover: { scale: 1.05 },
          tap: { scale: 0.95 },
          pulse: {
            scale: [1, 1.02, 1],
            transition: {
              duration: 2,
              repeat: Infinity,
              repeatType: 'loop' as const,
            },
          },
        }}
        onClick={onClick}
        aria-label={ariaLabel}
      >
        {children}
      </motion.button>
    );
  }
);
