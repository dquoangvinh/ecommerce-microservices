'use client';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';

interface MotionWrapperProps {
  children: React.ReactNode;
  className?: string;
  /** Animation class to apply when motion is allowed */
  animationClass?: string;
  /** Static class to apply when motion is reduced */
  staticClass?: string;
}

/**
 * Wrapper component that respects user's reduced motion preference
 * Removes animations when user prefers reduced motion
 */
export function MotionWrapper({
  children,
  className,
  animationClass = 'animate-in fade-in-0',
  staticClass = '',
}: MotionWrapperProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className={cn(
        className,
        prefersReducedMotion ? staticClass : animationClass
      )}
    >
      {children}
    </div>
  );
}

/**
 * CSS classes that respect reduced motion
 * Use these instead of direct animation classes
 */
export const motionSafeClasses = {
  fadeIn: 'motion-safe:animate-in motion-safe:fade-in-0',
  fadeOut: 'motion-safe:animate-out motion-safe:fade-out-0',
  slideIn: 'motion-safe:animate-in motion-safe:slide-in-from-bottom-4',
  slideOut: 'motion-safe:animate-out motion-safe:slide-out-to-bottom-4',
  scaleIn: 'motion-safe:animate-in motion-safe:zoom-in-95',
  scaleOut: 'motion-safe:animate-out motion-safe:zoom-out-95',
  pulse: 'motion-safe:animate-pulse',
  bounce: 'motion-safe:animate-bounce',
  spin: 'motion-safe:animate-spin',
} as const;

/**
 * Transition classes that respect reduced motion
 */
export const transitionClasses = {
  default: 'motion-safe:transition-all motion-reduce:transition-none',
  fast: 'motion-safe:transition-all motion-safe:duration-150 motion-reduce:transition-none',
  normal: 'motion-safe:transition-all motion-safe:duration-300 motion-reduce:transition-none',
  slow: 'motion-safe:transition-all motion-safe:duration-500 motion-reduce:transition-none',
} as const;
