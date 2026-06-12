'use client';

import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode, ElementType, HTMLAttributes } from 'react';
import {
  staggerContainer,
  staggerContainerFast,
  staggerContainerSlow,
  staggerItem,
  staggerItemScale,
} from '@/lib/motion-variants';
import { DURATIONS, EASINGS, STAGGER } from '@/lib/animations';

type StaggerSpeed = 'fast' | 'default' | 'slow';

interface StaggerContainerProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /**
   * Animation speed preset
   * - fast: 0.05s delay between items
   * - default: 0.1s delay between items
   * - slow: 0.15s delay between items
   * @default 'default'
   */
  speed?: StaggerSpeed;
  /**
   * Custom stagger delay in seconds
   * Overrides speed preset if provided
   */
  staggerDelay?: number;
  /**
   * Initial delay before first item animates
   * @default 0.1
   */
  delayChildren?: number;
  /**
   * HTML element to render as
   * @default 'div'
   */
  as?: ElementType;
  /**
   * Disable animation
   */
  disabled?: boolean;
}

const speedVariants: Record<StaggerSpeed, typeof staggerContainer> = {
  fast: staggerContainerFast,
  default: staggerContainer,
  slow: staggerContainerSlow,
};

/**
 * StaggerContainer - Animates children with staggered timing
 *
 * Children will animate in sequence when the container mounts.
 * Use StaggerItem as direct children for best results.
 *
 * @example
 * ```tsx
 * // Basic usage - items animate in sequence
 * <StaggerContainer>
 *   <StaggerItem>Item 1</StaggerItem>
 *   <StaggerItem>Item 2</StaggerItem>
 *   <StaggerItem>Item 3</StaggerItem>
 * </StaggerContainer>
 *
 * // Fast animation for quick lists
 * <StaggerContainer speed="fast">
 *   {items.map(item => (
 *     <StaggerItem key={item.id}>{item.name}</StaggerItem>
 *   ))}
 * </StaggerContainer>
 *
 * // Custom stagger timing
 * <StaggerContainer staggerDelay={0.2} delayChildren={0.3}>
 *   {/* items * /}
 * </StaggerContainer>
 *
 * // As a list element
 * <StaggerContainer as="ul">
 *   <StaggerItem as="li">List item 1</StaggerItem>
 *   <StaggerItem as="li">List item 2</StaggerItem>
 * </StaggerContainer>
 * ```
 */
export function StaggerContainer({
  children,
  className,
  speed = 'default',
  staggerDelay,
  delayChildren = 0.1,
  as = 'div',
  disabled = false,
  ...props
}: StaggerContainerProps) {
  const prefersReducedMotion = useReducedMotion();

  // Skip animation if disabled or user prefers reduced motion
  if (disabled || prefersReducedMotion) {
    const Component = as;
    return (
      <Component className={className} {...props}>
        {children}
      </Component>
    );
  }

  // Use custom stagger delay if provided, otherwise use speed preset
  const variants = staggerDelay
    ? {
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            staggerChildren: staggerDelay,
            delayChildren,
          },
        },
      }
    : {
        ...speedVariants[speed],
        visible: {
          ...speedVariants[speed].visible,
          transition: {
            ...(speedVariants[speed].visible as { transition: object }).transition,
            delayChildren,
          },
        },
      };

  // Get the element tag name as string for motion object indexing
  const tagName = typeof as === 'string' ? as : 'div';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MotionComponent = (motion as any)[tagName] || motion.div;

  return (
    <MotionComponent
      className={className}
      initial="hidden"
      animate="visible"
      variants={variants}
      {...props}
    >
      {children}
    </MotionComponent>
  );
}

type StaggerItemVariant = 'fade' | 'scale' | 'slideUp' | 'slideLeft' | 'slideRight';

interface StaggerItemProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /**
   * Animation variant
   * - fade: Simple fade with upward movement
   * - scale: Fade with scale effect (good for cards)
   * - slideUp: Slide up from bottom
   * - slideLeft: Slide from left
   * - slideRight: Slide from right
   * @default 'fade'
   */
  variant?: StaggerItemVariant;
  /**
   * HTML element to render as
   * @default 'div'
   */
  as?: ElementType;
  /**
   * Custom animation distance (pixels)
   * @default 20
   */
  distance?: number;
}

const itemVariants: Record<
  StaggerItemVariant,
  { hidden: object; visible: object }
> = {
  fade: staggerItem as { hidden: object; visible: object },
  scale: staggerItemScale as { hidden: object; visible: object },
  slideUp: {
    hidden: { opacity: 0, y: 40 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: DURATIONS.normal,
        ease: EASINGS.easeOut,
      },
    },
  },
  slideLeft: {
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
  slideRight: {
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
};

/**
 * StaggerItem - Individual item within StaggerContainer
 *
 * Must be a direct child of StaggerContainer for stagger effect to work.
 *
 * @example
 * ```tsx
 * <StaggerContainer>
 *   <StaggerItem>Default fade animation</StaggerItem>
 *   <StaggerItem variant="scale">Scale animation</StaggerItem>
 *   <StaggerItem variant="slideUp">Slide up</StaggerItem>
 * </StaggerContainer>
 *
 * // Custom element
 * <StaggerContainer as="ul">
 *   <StaggerItem as="li">List item</StaggerItem>
 * </StaggerContainer>
 * ```
 */
export function StaggerItem({
  children,
  className,
  variant = 'fade',
  as = 'div',
  distance,
  ...props
}: StaggerItemProps) {
  const prefersReducedMotion = useReducedMotion();

  // Skip animation if user prefers reduced motion
  if (prefersReducedMotion) {
    const Component = as;
    return (
      <Component className={className} {...props}>
        {children}
      </Component>
    );
  }

  // Get base variant and optionally customize distance
  let variants = itemVariants[variant];

  if (distance !== undefined) {
    const { hidden, visible } = variants;
    variants = {
      hidden: {
        ...hidden,
        y: 'y' in hidden ? distance : undefined,
        x: 'x' in hidden ? distance : undefined,
      },
      visible,
    };
  }

  // Get the element tag name as string for motion object indexing
  const tagName = typeof as === 'string' ? as : 'div';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MotionComponent = (motion as any)[tagName] || motion.div;

  return (
    <MotionComponent className={className} variants={variants} {...props}>
      {children}
    </MotionComponent>
  );
}

/**
 * ProductGrid - Pre-configured stagger container for product grids
 *
 * Optimized timing and variants for product card animations.
 *
 * @example
 * ```tsx
 * <ProductGrid>
 *   {products.map(product => (
 *     <ProductGridItem key={product.id}>
 *       <ProductCard product={product} />
 *     </ProductGridItem>
 *   ))}
 * </ProductGrid>
 * ```
 */
interface ProductGridProps {
  children: ReactNode;
  className?: string;
}

export function ProductGrid({ children, className }: ProductGridProps) {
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
            staggerChildren: STAGGER.fast,
            delayChildren: 0.05,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * ProductGridItem - Item within ProductGrid
 */
interface ProductGridItemProps {
  children: ReactNode;
  className?: string;
}

export function ProductGridItem({ children, className }: ProductGridItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={{
        hidden: {
          opacity: 0,
          y: 20,
          scale: 0.95,
        },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration: DURATIONS.normal,
            ease: EASINGS.easeOut,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
