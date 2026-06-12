/**
 * Motion Animation Utilities
 *
 * Central configuration for Motion library (formerly Framer Motion)
 * Provides consistent animation settings and reduced motion support
 *
 * @see https://motion.dev/docs/react
 */

import type { Transition } from 'motion/react';

// =============================================================================
// ANIMATION DURATIONS
// =============================================================================

export const DURATIONS = {
  instant: 0.1,
  fast: 0.2,
  normal: 0.3,
  slow: 0.5,
  slower: 0.7,
} as const;

// =============================================================================
// EASING FUNCTIONS
// =============================================================================

/**
 * Easing presets for different animation types
 * @see https://motion.dev/docs/react-transitions#easing
 */
export const EASINGS = {
  // Standard easings
  easeIn: [0.4, 0, 1, 1] as const,
  easeOut: [0, 0, 0.2, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,

  // Material Design easings
  standard: [0.2, 0, 0, 1] as const,
  decelerate: [0, 0, 0, 1] as const,
  accelerate: [0.3, 0, 1, 1] as const,

  // Custom smooth easings
  smooth: [0.25, 0.1, 0.25, 1] as const,
  bounce: [0.68, -0.55, 0.265, 1.55] as const,
} as const;

// =============================================================================
// SPRING PHYSICS PRESETS
// =============================================================================

/**
 * Spring animation presets for natural-feeling animations
 * @see https://motion.dev/docs/react-transitions#spring
 */
export const SPRINGS = {
  // Gentle, slow spring
  gentle: {
    type: 'spring' as const,
    stiffness: 120,
    damping: 14,
  },

  // Default spring - balanced
  default: {
    type: 'spring' as const,
    stiffness: 200,
    damping: 20,
  },

  // Bouncy spring - more playful
  bouncy: {
    type: 'spring' as const,
    stiffness: 400,
    damping: 10,
  },

  // Stiff spring - snappy, responsive
  stiff: {
    type: 'spring' as const,
    stiffness: 500,
    damping: 25,
  },

  // Quick spring - fast and responsive
  quick: {
    type: 'spring' as const,
    stiffness: 700,
    damping: 30,
  },
} satisfies Record<string, Transition>;

// =============================================================================
// TRANSITION PRESETS
// =============================================================================

/**
 * Pre-configured transition objects for common use cases
 */
export const TRANSITIONS = {
  // Fast fade
  fade: {
    duration: DURATIONS.fast,
    ease: EASINGS.easeOut,
  },

  // Standard slide animation
  slide: {
    duration: DURATIONS.normal,
    ease: EASINGS.standard,
  },

  // Page transition
  page: {
    duration: DURATIONS.slow,
    ease: EASINGS.smooth,
  },

  // Scale animations (buttons, cards)
  scale: SPRINGS.stiff,

  // Modal/dialog animations
  modal: SPRINGS.default,

  // Toast notifications
  toast: {
    duration: DURATIONS.normal,
    ease: EASINGS.decelerate,
  },
} satisfies Record<string, Transition>;

// =============================================================================
// STAGGER CONFIGURATIONS
// =============================================================================

/**
 * Stagger delay configurations for list animations
 */
export const STAGGER = {
  // Fast stagger for small lists
  fast: 0.05,

  // Default stagger timing
  default: 0.1,

  // Slow stagger for dramatic effect
  slow: 0.15,

  // Very slow for emphasis
  dramatic: 0.2,
} as const;

// =============================================================================
// REDUCED MOTION UTILITIES
// =============================================================================

/**
 * Check if user prefers reduced motion
 * Safe for SSR (returns false on server)
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Get transition based on reduced motion preference
 * Returns instant transition if user prefers reduced motion
 */
export function getAccessibleTransition(transition: Transition): Transition {
  if (prefersReducedMotion()) {
    return { duration: 0 };
  }
  return transition;
}

/**
 * Get animation values based on reduced motion preference
 * Returns static values if user prefers reduced motion
 */
export function getAccessibleAnimation<T extends Record<string, unknown>>(
  animated: T,
  static_: T
): T {
  if (prefersReducedMotion()) {
    return static_;
  }
  return animated;
}

// =============================================================================
// CSS ANIMATION UTILITIES
// =============================================================================

/**
 * CSS class for will-change optimization
 * Use sparingly - only on elements that will animate
 */
export const WILL_CHANGE_CLASSES = {
  transform: 'will-change-transform',
  opacity: 'will-change-[opacity]',
  transformOpacity: 'will-change-[transform,opacity]',
} as const;

/**
 * Generate a keyframe animation name
 * Useful for creating unique animation identifiers
 */
export function generateAnimationId(prefix = 'anim'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type Duration = (typeof DURATIONS)[keyof typeof DURATIONS];
export type Easing = (typeof EASINGS)[keyof typeof EASINGS];
export type Spring = (typeof SPRINGS)[keyof typeof SPRINGS];
export type StaggerDelay = (typeof STAGGER)[keyof typeof STAGGER];
