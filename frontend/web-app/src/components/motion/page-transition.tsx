'use client';

import { motion, MotionConfig, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { pageTransition, fadeInUp } from '@/lib/motion-variants';
import { DURATIONS, EASINGS } from '@/lib/animations';

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
  /**
   * Animation variant to use
   * @default 'default'
   */
  variant?: 'default' | 'fade' | 'slide';
  /**
   * Disable animation (useful for specific pages)
   */
  disabled?: boolean;
}

/**
 * PageTransition - Wraps page content with enter animation
 *
 * Automatically respects user's reduced motion preference via MotionConfig.
 *
 * @example
 * ```tsx
 * // In a page component
 * export default function ProductsPage() {
 *   return (
 *     <PageTransition>
 *       <h1>Products</h1>
 *       // ... page content
 *     </PageTransition>
 *   );
 * }
 * ```
 */
export function PageTransition({
  children,
  className,
  variant = 'default',
  disabled = false,
}: PageTransitionProps) {
  const prefersReducedMotion = useReducedMotion();

  // Skip animation if disabled or user prefers reduced motion
  if (disabled || prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const variants = {
    default: pageTransition,
    fade: {
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: {
          duration: DURATIONS.normal,
          ease: EASINGS.easeOut,
        },
      },
    },
    slide: fadeInUp,
  };

  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={variants[variant]}
    >
      {children}
    </motion.div>
  );
}

/**
 * PageContent - Animated main content wrapper with stagger children
 *
 * Use for page sections that should animate in sequence
 *
 * @example
 * ```tsx
 * <PageContent>
 *   <PageSection>Hero section</PageSection>
 *   <PageSection>Featured products</PageSection>
 *   <PageSection>Categories</PageSection>
 * </PageContent>
 * ```
 */
interface PageContentProps {
  children: ReactNode;
  className?: string;
  /**
   * Stagger delay between children
   * @default 0.1
   */
  staggerDelay?: number;
}

export function PageContent({
  children,
  className,
  staggerDelay = 0.1,
}: PageContentProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            staggerChildren: staggerDelay,
            delayChildren: 0.1,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * PageSection - Individual animated section within PageContent
 *
 * Should be used as direct children of PageContent for stagger effect
 */
interface PageSectionProps {
  children: ReactNode;
  className?: string;
}

export function PageSection({ children, className }: PageSectionProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <section className={className}>{children}</section>;
  }

  return (
    <motion.section
      className={className}
      variants={{
        hidden: {
          opacity: 0,
          y: 30,
        },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: DURATIONS.slow,
            ease: EASINGS.smooth,
          },
        },
      }}
    >
      {children}
    </motion.section>
  );
}

/**
 * AnimatedPresenceWrapper - Wraps AnimatePresence for page transitions
 *
 * Use in layouts to enable exit animations when navigating between pages.
 * Note: Next.js App Router doesn't fully support exit animations yet.
 *
 * @example
 * ```tsx
 * // In layout.tsx
 * <AnimatedPresenceWrapper>
 *   {children}
 * </AnimatedPresenceWrapper>
 * ```
 */
interface AnimatedPresenceWrapperProps {
  children: ReactNode;
}

export function AnimatedPresenceWrapper({
  children,
}: AnimatedPresenceWrapperProps) {
  // Note: AnimatePresence requires dynamic keys for exit animations
  // In Next.js App Router, this is limited - keeping simple for now
  return (
    <MotionConfig reducedMotion="user">
      {children}
    </MotionConfig>
  );
}
