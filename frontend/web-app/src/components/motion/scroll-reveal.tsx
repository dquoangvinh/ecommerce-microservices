'use client';

import { motion, useInView, useReducedMotion } from 'motion/react';
import { useRef, type ReactNode } from 'react';
import {
  scrollReveal,
  scrollRevealLeft,
  scrollRevealRight,
  scrollRevealScale,
} from '@/lib/motion-variants';
import { DURATIONS, EASINGS } from '@/lib/animations';

type ScrollRevealDirection = 'up' | 'down' | 'left' | 'right' | 'scale' | 'none';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  /**
   * Direction of the reveal animation
   * @default 'up'
   */
  direction?: ScrollRevealDirection;
  /**
   * Only animate once when entering viewport
   * @default true
   */
  once?: boolean;
  /**
   * Delay before animation starts (seconds)
   * @default 0
   */
  delay?: number;
  /**
   * Animation duration (seconds)
   * @default 0.5
   */
  duration?: number;
  /**
   * Amount of element that needs to be visible (0-1)
   * @default 0.1
   */
  amount?: number;
}

const directionVariants = {
  up: scrollReveal,
  down: {
    hidden: { opacity: 0, y: -50 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: DURATIONS.slow,
        ease: EASINGS.easeOut,
      },
    },
  },
  left: scrollRevealLeft,
  right: scrollRevealRight,
  scale: scrollRevealScale,
  none: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        duration: DURATIONS.slow,
        ease: EASINGS.easeOut,
      },
    },
  },
};

/**
 * ScrollReveal - Animate elements when they enter the viewport
 *
 * @example
 * ```tsx
 * <ScrollReveal>
 *   <h2>This fades up when scrolled into view</h2>
 * </ScrollReveal>
 *
 * <ScrollReveal direction="left" delay={0.2}>
 *   <p>This slides in from the left with a delay</p>
 * </ScrollReveal>
 *
 * <ScrollReveal direction="scale">
 *   <div>This scales in</div>
 * </ScrollReveal>
 * ```
 */
export function ScrollReveal({
  children,
  className,
  direction = 'up',
  once = true,
  delay = 0,
  duration,
  amount = 0.1,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, {
    once,
    amount,
  });
  const prefersReducedMotion = useReducedMotion();

  // Get base variant
  const baseVariant = directionVariants[direction];

  // Apply custom duration and delay if provided
  const variants = {
    hidden: baseVariant.hidden,
    visible: {
      ...baseVariant.visible,
      transition: {
        ...(baseVariant.visible as { transition?: object }).transition,
        duration: duration ?? DURATIONS.slow,
        delay,
      },
    },
  };

  // Skip animation if user prefers reduced motion
  if (prefersReducedMotion) {
    return (
      <div ref={ref} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      className={className}
      initial="hidden"
      animate={isInView ? 'visible' : 'hidden'}
      variants={variants}
    >
      {children}
    </motion.div>
  );
}

/**
 * ScrollRevealGroup - Container for multiple scroll reveal items with stagger
 *
 * @example
 * ```tsx
 * <ScrollRevealGroup>
 *   <ScrollRevealItem>Item 1</ScrollRevealItem>
 *   <ScrollRevealItem>Item 2</ScrollRevealItem>
 *   <ScrollRevealItem>Item 3</ScrollRevealItem>
 * </ScrollRevealGroup>
 * ```
 */
interface ScrollRevealGroupProps {
  children: ReactNode;
  className?: string;
  /**
   * Stagger delay between children
   * @default 0.1
   */
  staggerDelay?: number;
  /**
   * Only animate once when entering viewport
   * @default true
   */
  once?: boolean;
}

export function ScrollRevealGroup({
  children,
  className,
  staggerDelay = 0.1,
  once = true,
}: ScrollRevealGroupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once });
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div ref={ref} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      className={className}
      initial="hidden"
      animate={isInView ? 'visible' : 'hidden'}
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * ScrollRevealItem - Item within ScrollRevealGroup
 */
interface ScrollRevealItemProps {
  children: ReactNode;
  className?: string;
  /**
   * Direction of the reveal animation
   * @default 'up'
   */
  direction?: 'up' | 'left' | 'right' | 'scale';
}

export function ScrollRevealItem({
  children,
  className,
  direction = 'up',
}: ScrollRevealItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const itemVariants = {
    up: {
      hidden: { opacity: 0, y: 30 },
      visible: {
        opacity: 1,
        y: 0,
        transition: {
          duration: DURATIONS.normal,
          ease: EASINGS.easeOut,
        },
      },
    },
    left: {
      hidden: { opacity: 0, x: -30 },
      visible: {
        opacity: 1,
        x: 0,
        transition: {
          duration: DURATIONS.normal,
          ease: EASINGS.easeOut,
        },
      },
    },
    right: {
      hidden: { opacity: 0, x: 30 },
      visible: {
        opacity: 1,
        x: 0,
        transition: {
          duration: DURATIONS.normal,
          ease: EASINGS.easeOut,
        },
      },
    },
    scale: {
      hidden: { opacity: 0, scale: 0.9 },
      visible: {
        opacity: 1,
        scale: 1,
        transition: {
          duration: DURATIONS.normal,
          ease: EASINGS.easeOut,
        },
      },
    },
  };

  return (
    <motion.div className={className} variants={itemVariants[direction]}>
      {children}
    </motion.div>
  );
}

/**
 * useScrollReveal - Hook for custom scroll reveal implementations
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { ref, isInView } = useScrollReveal();
 *
 *   return (
 *     <motion.div
 *       ref={ref}
 *       animate={isInView ? { opacity: 1 } : { opacity: 0 }}
 *       initial={{ opacity: 0 }}
 *     >
 *       Content
 *     </motion.div>
 *   );
 * }
 * ```
 */
export function useScrollReveal(options?: {
  once?: boolean;
  amount?: number;
}) {
  const { once = true, amount = 0.1 } = options || {};
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once, amount });

  return {
    ref,
    isInView,
  };
}
