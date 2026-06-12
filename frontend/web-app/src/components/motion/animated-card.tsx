'use client';

import { motion, useReducedMotion, type Variants } from 'motion/react';
import { forwardRef, type ReactNode, type MouseEvent } from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS, DURATIONS, EASINGS } from '@/lib/animations';
import { cardInteraction } from '@/lib/motion-variants';

type CardVariant = 'default' | 'lift' | 'glow' | 'border' | 'none';

interface AnimatedCardProps {
  children: ReactNode;
  className?: string;
  /**
   * Animation variant
   * - default: Scale and shadow on hover
   * - lift: Lift up with shadow
   * - glow: Subtle glow effect
   * - border: Border color transition
   * - none: No animation
   * @default 'default'
   */
  variant?: CardVariant;
  /**
   * Disable hover animations (but keep mount animation)
   */
  disableHover?: boolean;
  /**
   * Custom hover scale
   * @default 1.02
   */
  hoverScale?: number;
  /**
   * Click handler
   */
  onClick?: (e: MouseEvent<HTMLDivElement>) => void;
}

const cardVariants: Record<CardVariant, Variants> = {
  default: cardInteraction,
  lift: {
    rest: {
      y: 0,
      boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
    },
    hover: {
      y: -4,
      boxShadow: '0 12px 30px rgba(0,0,0,0.15)',
      transition: SPRINGS.stiff,
    },
    tap: {
      y: 0,
      transition: { duration: DURATIONS.instant },
    },
  },
  glow: {
    rest: {
      boxShadow: '0 0 0 rgba(59, 130, 246, 0)',
    },
    hover: {
      boxShadow: '0 0 20px rgba(59, 130, 246, 0.3)',
      transition: { duration: DURATIONS.normal },
    },
    tap: {
      boxShadow: '0 0 10px rgba(59, 130, 246, 0.2)',
      transition: { duration: DURATIONS.instant },
    },
  },
  border: {
    rest: {
      borderColor: 'transparent',
    },
    hover: {
      borderColor: 'rgb(59, 130, 246)',
      transition: { duration: DURATIONS.normal },
    },
  },
  none: {
    rest: {},
    hover: {},
    tap: {},
  },
};

/**
 * AnimatedCard - Card with hover and tap animations
 *
 * @example
 * ```tsx
 * // Basic usage
 * <AnimatedCard>
 *   <CardContent />
 * </AnimatedCard>
 *
 * // Lift effect
 * <AnimatedCard variant="lift">
 *   <ProductDetails />
 * </AnimatedCard>
 * ```
 */
export const AnimatedCard = forwardRef<HTMLDivElement, AnimatedCardProps>(
  function AnimatedCard(
    {
      children,
      className,
      variant = 'default',
      disableHover = false,
      hoverScale = 1.02,
      onClick,
    },
    ref
  ) {
    const prefersReducedMotion = useReducedMotion();

    // Skip animation if user prefers reduced motion
    if (prefersReducedMotion || variant === 'none') {
      return (
        <div ref={ref} className={className} onClick={onClick}>
          {children}
        </div>
      );
    }

    // Get variant or create custom with scale
    let variants = cardVariants[variant];
    if (variant === 'default' && hoverScale !== 1.02) {
      variants = {
        rest: {
          scale: 1,
          boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
        },
        hover: {
          scale: hoverScale,
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
          transition: SPRINGS.stiff,
        },
        tap: {
          scale: 0.98,
          transition: { duration: DURATIONS.instant },
        },
      };
    }

    return (
      <motion.div
        ref={ref}
        className={className}
        initial="rest"
        whileHover={disableHover ? undefined : 'hover'}
        whileTap={disableHover ? undefined : 'tap'}
        variants={variants}
        onClick={onClick}
      >
        {children}
      </motion.div>
    );
  }
);

/**
 * AnimatedProductCard - Pre-configured card for product listings
 *
 * Optimized animations for e-commerce product cards.
 *
 * @example
 * ```tsx
 * <AnimatedProductCard onClick={() => navigate(`/products/${slug}`)}>
 *   <Image ... />
 *   <ProductInfo />
 * </AnimatedProductCard>
 * ```
 */
interface AnimatedProductCardProps {
  children: ReactNode;
  className?: string;
  onClick?: (e: MouseEvent<HTMLDivElement>) => void;
}

export const AnimatedProductCard = forwardRef<
  HTMLDivElement,
  AnimatedProductCardProps
>(function AnimatedProductCard(
  { children, className, onClick },
  ref
) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div ref={ref} className={className} onClick={onClick}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      className={cn('group cursor-pointer', className)}
      initial="rest"
      whileHover="hover"
      whileTap="tap"
      variants={{
        rest: {
          scale: 1,
          y: 0,
        },
        hover: {
          scale: 1.02,
          y: -4,
          transition: {
            type: 'spring',
            stiffness: 400,
            damping: 25,
          },
        },
        tap: {
          scale: 0.98,
          y: 0,
          transition: { duration: DURATIONS.instant },
        },
      }}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
});

/**
 * CardImage - Animated image container with zoom effect
 *
 * Use inside AnimatedProductCard for image zoom on hover.
 *
 * @example
 * ```tsx
 * <AnimatedProductCard>
 *   <CardImage>
 *     <Image src={...} alt={...} />
 *   </CardImage>
 *   <CardContent>...</CardContent>
 * </AnimatedProductCard>
 * ```
 */
interface CardImageProps {
  children: ReactNode;
  className?: string;
  /**
   * Zoom scale on hover
   * @default 1.05
   */
  zoomScale?: number;
}

export const CardImage = forwardRef<HTMLDivElement, CardImageProps>(
  function CardImage({ children, className, zoomScale = 1.05 }, ref) {
    const prefersReducedMotion = useReducedMotion();

    if (prefersReducedMotion) {
      return (
        <div ref={ref} className={cn('overflow-hidden', className)}>
          {children}
        </div>
      );
    }

    return (
      <div ref={ref} className={cn('overflow-hidden', className)}>
        <motion.div
          className="h-full w-full"
          variants={{
            rest: { scale: 1 },
            hover: {
              scale: zoomScale,
              transition: {
                duration: DURATIONS.slow,
                ease: EASINGS.easeOut,
              },
            },
          }}
        >
          {children}
        </motion.div>
      </div>
    );
  }
);

/**
 * AnimatedBadge - Badge with entrance animation
 *
 * @example
 * ```tsx
 * <AnimatedBadge>Sale -20%</AnimatedBadge>
 * <AnimatedBadge variant="pop">New</AnimatedBadge>
 * ```
 */
interface AnimatedBadgeProps {
  children: ReactNode;
  className?: string;
  /**
   * Animation variant
   * - pop: Scale in with bounce
   * - slide: Slide in from left
   * - fade: Simple fade in
   * @default 'pop'
   */
  variant?: 'pop' | 'slide' | 'fade';
  /**
   * Delay before animation starts
   * @default 0.3
   */
  delay?: number;
}

export const AnimatedBadge = forwardRef<HTMLSpanElement, AnimatedBadgeProps>(
  function AnimatedBadge(
    { children, className, variant = 'pop', delay = 0.3 },
    ref
  ) {
    const prefersReducedMotion = useReducedMotion();

    if (prefersReducedMotion) {
      return (
        <span ref={ref} className={className}>
          {children}
        </span>
      );
    }

    const variants = {
      pop: {
        hidden: { opacity: 0, scale: 0 },
        visible: {
          opacity: 1,
          scale: 1,
          transition: {
            ...SPRINGS.bouncy,
            delay,
          },
        },
      },
      slide: {
        hidden: { opacity: 0, x: -20 },
        visible: {
          opacity: 1,
          x: 0,
          transition: {
            duration: DURATIONS.normal,
            ease: EASINGS.easeOut,
            delay,
          },
        },
      },
      fade: {
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            duration: DURATIONS.normal,
            delay,
          },
        },
      },
    };

    return (
      <motion.span
        ref={ref}
        className={className}
        initial="hidden"
        animate="visible"
        variants={variants[variant]}
      >
        {children}
      </motion.span>
    );
  }
);

/**
 * AnimatedPrice - Price with counter animation
 *
 * @example
 * ```tsx
 * <AnimatedPrice>$99.99</AnimatedPrice>
 * ```
 */
interface AnimatedPriceProps {
  children: ReactNode;
  className?: string;
}

export const AnimatedPrice = forwardRef<HTMLSpanElement, AnimatedPriceProps>(
  function AnimatedPrice(
    { children, className },
    ref
  ) {
    const prefersReducedMotion = useReducedMotion();

    if (prefersReducedMotion) {
      return (
        <span ref={ref} className={className}>
          {children}
        </span>
      );
    }

    return (
      <motion.span
        ref={ref}
        className={className}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: DURATIONS.normal,
          ease: EASINGS.easeOut,
        }}
      >
        {children}
      </motion.span>
    );
  }
);
