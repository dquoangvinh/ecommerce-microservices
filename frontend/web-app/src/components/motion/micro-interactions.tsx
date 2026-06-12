'use client';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useTransform,
  useSpring,
} from 'motion/react';
import {
  forwardRef,
  type ReactNode,
  useEffect,
  useState,
} from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS, DURATIONS, EASINGS } from '@/lib/animations';

// =============================================================================
// CART BADGE
// =============================================================================

interface CartBadgeProps {
  /**
   * Number of items in cart
   */
  count: number;
  /**
   * Maximum number to display (shows "99+" if exceeded)
   * @default 99
   */
  maxCount?: number;
  className?: string;
}

/**
 * CartBadge - Animated badge for cart item count
 *
 * Animates when count changes with a pop effect.
 *
 * @example
 * ```tsx
 * <button className="relative">
 *   <ShoppingCart />
 *   <CartBadge count={itemCount} className="absolute -top-2 -right-2" />
 * </button>
 * ```
 */
export const CartBadge = forwardRef<HTMLSpanElement, CartBadgeProps>(
  function CartBadge({ count, maxCount = 99, className }, ref) {
    const prefersReducedMotion = useReducedMotion();
    const displayCount = count > maxCount ? `${maxCount}+` : count;

    if (count === 0) return null;

    if (prefersReducedMotion) {
      return (
        <span
          ref={ref}
          className={cn(
            'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-medium text-white',
            className
          )}
        >
          {displayCount}
        </span>
      );
    }

    return (
      <AnimatePresence mode="wait">
        <motion.span
          key={count}
          ref={ref}
          className={cn(
            'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-medium text-white',
            className
          )}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={SPRINGS.bouncy}
        >
          {displayCount}
        </motion.span>
      </AnimatePresence>
    );
  }
);

// =============================================================================
// ANIMATED TOGGLE / SWITCH
// =============================================================================

interface AnimatedToggleProps {
  /**
   * Whether the toggle is on
   */
  checked: boolean;
  /**
   * Callback when toggle changes
   */
  onChange: (checked: boolean) => void;
  /**
   * Disable the toggle
   */
  disabled?: boolean;
  /**
   * Size variant
   * @default 'default'
   */
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}

const toggleSizes = {
  sm: { track: 'h-5 w-9', thumb: 'h-4 w-4', translate: 16 },
  default: { track: 'h-6 w-11', thumb: 'h-5 w-5', translate: 20 },
  lg: { track: 'h-7 w-14', thumb: 'h-6 w-6', translate: 28 },
};

/**
 * AnimatedToggle - Switch with smooth spring animation
 *
 * @example
 * ```tsx
 * const [enabled, setEnabled] = useState(false);
 *
 * <AnimatedToggle
 *   checked={enabled}
 *   onChange={setEnabled}
 * />
 * ```
 */
export function AnimatedToggle({
  checked,
  onChange,
  disabled = false,
  size = 'default',
  className,
}: AnimatedToggleProps) {
  const prefersReducedMotion = useReducedMotion();
  const { track, thumb, translate } = toggleSizes[size];

  const handleClick = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  if (prefersReducedMotion) {
    return (
      <button
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={handleClick}
        className={cn(
          'relative inline-flex shrink-0 cursor-pointer rounded-full transition-colors',
          track,
          checked ? 'bg-primary' : 'bg-gray-200 dark:bg-gray-700',
          disabled && 'cursor-not-allowed opacity-50',
          className
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block transform rounded-full bg-white shadow-lg',
            thumb
          )}
          style={{
            transform: `translateX(${checked ? translate : 2}px)`,
          }}
        />
      </button>
    );
  }

  return (
    <motion.button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer rounded-full',
        track,
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
      animate={{
        backgroundColor: checked ? 'rgb(59, 130, 246)' : 'rgb(229, 231, 235)',
      }}
      transition={{ duration: DURATIONS.fast }}
    >
      <motion.span
        className={cn(
          'pointer-events-none inline-block rounded-full bg-white shadow-lg',
          thumb
        )}
        animate={{
          x: checked ? translate : 2,
        }}
        transition={SPRINGS.stiff}
      />
    </motion.button>
  );
}

// =============================================================================
// LOADING SPINNER
// =============================================================================

interface AnimatedSpinnerProps {
  /**
   * Size in pixels
   * @default 24
   */
  size?: number;
  /**
   * Spinner color
   * @default 'currentColor'
   */
  color?: string;
  className?: string;
}

/**
 * AnimatedSpinner - Smooth rotating spinner
 *
 * @example
 * ```tsx
 * <AnimatedSpinner size={32} />
 * ```
 */
export function AnimatedSpinner({
  size = 24,
  color = 'currentColor',
  className,
}: AnimatedSpinnerProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className={cn('inline-block', className)}
      style={{ width: size, height: size }}
    >
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        animate={prefersReducedMotion ? {} : { rotate: 360 }}
        transition={{
          duration: 1,
          repeat: Infinity,
          ease: 'linear',
        }}
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke={color}
          strokeWidth="3"
          strokeOpacity="0.25"
        />
        <path
          d="M12 2a10 10 0 0 1 10 10"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </motion.svg>
    </div>
  );
}

// =============================================================================
// LOADING DOTS
// =============================================================================

interface LoadingDotsProps {
  /**
   * Dot size in pixels
   * @default 8
   */
  dotSize?: number;
  /**
   * Dot color
   * @default 'currentColor'
   */
  color?: string;
  className?: string;
}

/**
 * LoadingDots - Three bouncing dots loader
 *
 * @example
 * ```tsx
 * <LoadingDots />
 * ```
 */
export function LoadingDots({
  dotSize = 8,
  color = 'currentColor',
  className,
}: LoadingDotsProps) {
  const prefersReducedMotion = useReducedMotion();

  const dotStyle = {
    width: dotSize,
    height: dotSize,
    borderRadius: '50%',
    backgroundColor: color,
  };

  if (prefersReducedMotion) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <span style={dotStyle} />
        <span style={dotStyle} />
        <span style={dotStyle} />
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          style={dotStyle}
          animate={{ y: [0, -8, 0] }}
          transition={{
            duration: 0.6,
            repeat: Infinity,
            delay: i * 0.15,
            ease: EASINGS.easeInOut,
          }}
        />
      ))}
    </div>
  );
}

// =============================================================================
// SUCCESS CHECKMARK
// =============================================================================

interface SuccessCheckmarkProps {
  /**
   * Size in pixels
   * @default 48
   */
  size?: number;
  /**
   * Checkmark color
   * @default '#22c55e'
   */
  color?: string;
  /**
   * Whether to show the checkmark
   */
  show?: boolean;
  className?: string;
}

/**
 * SuccessCheckmark - Animated checkmark for success states
 *
 * @example
 * ```tsx
 * <SuccessCheckmark show={isSuccess} />
 * ```
 */
export function SuccessCheckmark({
  size = 48,
  color = '#22c55e',
  show = true,
  className,
}: SuccessCheckmarkProps) {
  const prefersReducedMotion = useReducedMotion();

  if (!show) return null;

  if (prefersReducedMotion) {
    return (
      <div
        className={cn('inline-flex', className)}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 52 52" fill="none">
          <circle cx="26" cy="26" r="25" fill={color} />
          <path
            d="M14.1 27.2l7.1 7.2 16.7-16.8"
            stroke="white"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={cn('inline-flex', className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 52 52" fill="none">
        <motion.circle
          cx="26"
          cy="26"
          r="25"
          fill={color}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={SPRINGS.bouncy}
        />
        <motion.path
          d="M14.1 27.2l7.1 7.2 16.7-16.8"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 0.4,
            delay: 0.2,
            ease: EASINGS.easeOut,
          }}
        />
      </svg>
    </div>
  );
}

// =============================================================================
// ERROR SHAKE
// =============================================================================

interface ShakeContainerProps {
  children: ReactNode;
  className?: string;
  /**
   * Trigger shake animation
   */
  shake?: boolean;
  /**
   * Callback when shake animation completes
   */
  onShakeComplete?: () => void;
}

/**
 * ShakeContainer - Shake animation for error states
 *
 * @example
 * ```tsx
 * const [hasError, setHasError] = useState(false);
 *
 * <ShakeContainer shake={hasError} onShakeComplete={() => setHasError(false)}>
 *   <Input />
 * </ShakeContainer>
 * ```
 */
export function ShakeContainer({
  children,
  shake = false,
  onShakeComplete,
  className,
}: ShakeContainerProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      animate={
        shake
          ? {
              x: [0, -10, 10, -10, 10, -5, 5, 0],
            }
          : {}
      }
      transition={{
        duration: 0.5,
        ease: EASINGS.easeOut,
      }}
      onAnimationComplete={() => {
        if (shake && onShakeComplete) {
          onShakeComplete();
        }
      }}
    >
      {children}
    </motion.div>
  );
}

// =============================================================================
// HEART / FAVORITE BUTTON
// =============================================================================

interface AnimatedHeartProps {
  /**
   * Whether the item is favorited
   */
  filled: boolean;
  /**
   * Callback when clicked
   */
  onClick: () => void;
  /**
   * Size in pixels
   * @default 24
   */
  size?: number;
  className?: string;
}

/**
 * AnimatedHeart - Heart icon with pop animation for favorites
 *
 * @example
 * ```tsx
 * const [isFavorite, setIsFavorite] = useState(false);
 *
 * <AnimatedHeart
 *   filled={isFavorite}
 *   onClick={() => setIsFavorite(!isFavorite)}
 * />
 * ```
 */
export function AnimatedHeart({
  filled,
  onClick,
  size = 24,
  className,
}: AnimatedHeartProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <button
        onClick={onClick}
        className={cn('focus:outline-none', className)}
        aria-label={filled ? 'Remove from favorites' : 'Add to favorites'}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill={filled ? '#ef4444' : 'none'}
          stroke={filled ? '#ef4444' : 'currentColor'}
          strokeWidth="2"
        >
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </button>
    );
  }

  return (
    <motion.button
      onClick={onClick}
      className={cn('focus:outline-none', className)}
      aria-label={filled ? 'Remove from favorites' : 'Add to favorites'}
      whileTap={{ scale: 0.9 }}
    >
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={filled ? '#ef4444' : 'none'}
        stroke={filled ? '#ef4444' : 'currentColor'}
        strokeWidth="2"
        animate={
          filled
            ? { scale: [1, 1.2, 1] }
            : { scale: 1 }
        }
        transition={SPRINGS.bouncy}
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </motion.svg>
    </motion.button>
  );
}

// =============================================================================
// COPY BUTTON
// =============================================================================

interface AnimatedCopyButtonProps {
  /**
   * Text to copy
   */
  text: string;
  /**
   * Callback after successful copy
   */
  onCopy?: () => void;
  /**
   * Size in pixels
   * @default 20
   */
  size?: number;
  className?: string;
}

/**
 * AnimatedCopyButton - Copy button with success checkmark animation
 *
 * @example
 * ```tsx
 * <AnimatedCopyButton text={codeSnippet} />
 * ```
 */
export function AnimatedCopyButton({
  text,
  onCopy,
  size = 20,
  className,
}: AnimatedCopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      console.error('Failed to copy text');
    }
  };

  if (prefersReducedMotion) {
    return (
      <button
        onClick={handleCopy}
        className={cn('focus:outline-none', className)}
        aria-label={copied ? 'Copied!' : 'Copy to clipboard'}
      >
        {copied ? (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        )}
      </button>
    );
  }

  return (
    <motion.button
      onClick={handleCopy}
      className={cn('focus:outline-none', className)}
      aria-label={copied ? 'Copied!' : 'Copy to clipboard'}
      whileTap={{ scale: 0.9 }}
    >
      <AnimatePresence mode="wait">
        {copied ? (
          <motion.svg
            key="check"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={SPRINGS.stiff}
          >
            <motion.polyline
              points="20 6 9 17 4 12"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.3 }}
            />
          </motion.svg>
        ) : (
          <motion.svg
            key="copy"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={SPRINGS.stiff}
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </motion.svg>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// =============================================================================
// PROGRESS BAR
// =============================================================================

interface AnimatedProgressProps {
  /**
   * Progress value (0-100)
   */
  value: number;
  /**
   * Show percentage text
   * @default false
   */
  showValue?: boolean;
  /**
   * Progress bar color
   * @default 'rgb(59, 130, 246)'
   */
  color?: string;
  /**
   * Height in pixels
   * @default 4
   */
  height?: number;
  className?: string;
}

/**
 * AnimatedProgress - Smooth animated progress bar
 *
 * @example
 * ```tsx
 * <AnimatedProgress value={75} showValue />
 * ```
 */
export function AnimatedProgress({
  value,
  showValue = false,
  color = 'rgb(59, 130, 246)',
  height = 4,
  className,
}: AnimatedProgressProps) {
  const prefersReducedMotion = useReducedMotion();
  const clampedValue = Math.min(100, Math.max(0, value));

  if (prefersReducedMotion) {
    return (
      <div className={cn('w-full', className)}>
        <div
          className="overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
          style={{ height }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${clampedValue}%`,
              backgroundColor: color,
            }}
          />
        </div>
        {showValue && (
          <span className="mt-1 text-sm text-gray-600">{clampedValue}%</span>
        )}
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      <div
        className="overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
        style={{ height }}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${clampedValue}%` }}
          transition={{
            duration: DURATIONS.slow,
            ease: EASINGS.easeOut,
          }}
        />
      </div>
      {showValue && (
        <motion.span
          className="mt-1 text-sm text-gray-600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {clampedValue}%
        </motion.span>
      )}
    </div>
  );
}

// =============================================================================
// NUMBER COUNTER
// =============================================================================

interface AnimatedCounterProps {
  /**
   * Target number to animate to
   */
  value: number;
  /**
   * Duration of animation in seconds
   * @default 1.5
   */
  duration?: number;
  /**
   * Number of decimal places
   * @default 0
   */
  decimals?: number;
  /**
   * Prefix (e.g., '$')
   */
  prefix?: string;
  /**
   * Suffix (e.g., '%', 'k')
   */
  suffix?: string;
  className?: string;
}

/**
 * AnimatedCounter - Animated number counter
 *
 * @example
 * ```tsx
 * <AnimatedCounter value={1234} prefix="$" />
 * <AnimatedCounter value={99.9} suffix="%" decimals={1} />
 * ```
 */
export function AnimatedCounter({
  value,
  duration = 1.5,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
}: AnimatedCounterProps) {
  const prefersReducedMotion = useReducedMotion();
  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, {
    duration: duration * 1000,
    bounce: 0,
  });
  const displayValue = useTransform(springValue, (latest) =>
    `${prefix}${latest.toFixed(decimals)}${suffix}`
  );
  const [display, setDisplay] = useState(`${prefix}0${suffix}`);

  useEffect(() => {
    motionValue.set(value);
  }, [value, motionValue]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplay(`${prefix}${value.toFixed(decimals)}${suffix}`);
      return;
    }

    const unsubscribe = displayValue.on('change', (latest) => {
      setDisplay(latest);
    });

    return () => unsubscribe();
  }, [displayValue, prefersReducedMotion, prefix, suffix, value, decimals]);

  return (
    <span className={className}>
      {display}
    </span>
  );
}
