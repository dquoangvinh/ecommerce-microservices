/**
 * Motion Animation Variants
 *
 * Reusable animation variants for Motion library
 * Use these with motion components: <motion.div variants={fadeIn} />
 *
 * @see https://motion.dev/docs/react-animation#variants
 */

import type { Variants, Transition } from 'motion/react';
import { DURATIONS, EASINGS, SPRINGS, STAGGER } from './animations';

// =============================================================================
// FADE VARIANTS
// =============================================================================

/**
 * Simple fade in animation
 */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: { opacity: 0 },
};

/**
 * Fade in with upward movement
 */
export const fadeInUp: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    opacity: 0,
    y: 20,
  },
};

/**
 * Fade in with downward movement
 */
export const fadeInDown: Variants = {
  hidden: {
    opacity: 0,
    y: -20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    opacity: 0,
    y: -20,
  },
};

/**
 * Fade in from left
 */
export const fadeInLeft: Variants = {
  hidden: {
    opacity: 0,
    x: -20,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    opacity: 0,
    x: -20,
  },
};

/**
 * Fade in from right
 */
export const fadeInRight: Variants = {
  hidden: {
    opacity: 0,
    x: 20,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    opacity: 0,
    x: 20,
  },
};

// =============================================================================
// SCALE VARIANTS
// =============================================================================

/**
 * Scale in from center
 */
export const scaleIn: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.9,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: SPRINGS.default,
  },
  exit: {
    opacity: 0,
    scale: 0.9,
  },
};

/**
 * Scale in with bounce effect
 */
export const scaleInBounce: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.8,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: SPRINGS.bouncy,
  },
  exit: {
    opacity: 0,
    scale: 0.8,
  },
};

/**
 * Pop effect for buttons and interactive elements
 */
export const pop: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.5,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: SPRINGS.stiff,
  },
  exit: {
    opacity: 0,
    scale: 0.5,
    transition: { duration: DURATIONS.fast },
  },
};

// =============================================================================
// SLIDE VARIANTS
// =============================================================================

/**
 * Slide in from bottom
 */
export const slideUp: Variants = {
  hidden: {
    y: '100%',
  },
  visible: {
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    y: '100%',
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.easeIn,
    },
  },
};

/**
 * Slide in from top
 */
export const slideDown: Variants = {
  hidden: {
    y: '-100%',
  },
  visible: {
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    y: '-100%',
  },
};

/**
 * Slide in from left
 */
export const slideLeft: Variants = {
  hidden: {
    x: '-100%',
  },
  visible: {
    x: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    x: '-100%',
  },
};

/**
 * Slide in from right
 */
export const slideRight: Variants = {
  hidden: {
    x: '100%',
  },
  visible: {
    x: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
  exit: {
    x: '100%',
  },
};

// =============================================================================
// PAGE TRANSITION VARIANTS
// =============================================================================

/**
 * Page enter animation - fade up
 */
export const pageEnter: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.slow,
      ease: EASINGS.smooth,
    },
  },
};

/**
 * Page exit animation
 */
export const pageExit: Variants = {
  exit: {
    opacity: 0,
    y: -10,
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.easeIn,
    },
  },
};

/**
 * Combined page transition
 */
export const pageTransition: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.slow,
      ease: EASINGS.smooth,
    },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: {
      duration: DURATIONS.fast,
      ease: EASINGS.easeIn,
    },
  },
};

// =============================================================================
// STAGGER CONTAINER VARIANTS
// =============================================================================

/**
 * Container for staggered children animations
 */
export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: STAGGER.default,
      delayChildren: 0.1,
    },
  },
};

/**
 * Fast stagger container
 */
export const staggerContainerFast: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: STAGGER.fast,
      delayChildren: 0.05,
    },
  },
};

/**
 * Slow stagger container
 */
export const staggerContainerSlow: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: STAGGER.slow,
      delayChildren: 0.15,
    },
  },
};

/**
 * Stagger item - use with stagger containers
 */
export const staggerItem: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.normal,
      ease: EASINGS.easeOut,
    },
  },
};

/**
 * Stagger item with scale - for cards
 */
export const staggerItemScale: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.9,
    y: 20,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRINGS.default,
  },
};

// =============================================================================
// MODAL/DIALOG VARIANTS
// =============================================================================

/**
 * Modal backdrop
 */
export const modalBackdrop: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: DURATIONS.fast },
  },
  exit: {
    opacity: 0,
    transition: { duration: DURATIONS.fast },
  },
};

/**
 * Modal content - scale + fade
 */
export const modalContent: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.95,
    y: -10,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: SPRINGS.default,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 10,
    transition: { duration: DURATIONS.fast },
  },
};

/**
 * Drawer from right
 */
export const drawerRight: Variants = {
  hidden: {
    x: '100%',
  },
  visible: {
    x: 0,
    transition: {
      type: 'spring',
      damping: 25,
      stiffness: 200,
    },
  },
  exit: {
    x: '100%',
    transition: { duration: DURATIONS.fast },
  },
};

/**
 * Drawer from left
 */
export const drawerLeft: Variants = {
  hidden: {
    x: '-100%',
  },
  visible: {
    x: 0,
    transition: {
      type: 'spring',
      damping: 25,
      stiffness: 200,
    },
  },
  exit: {
    x: '-100%',
    transition: { duration: DURATIONS.fast },
  },
};

// =============================================================================
// TOAST/NOTIFICATION VARIANTS
// =============================================================================

/**
 * Toast from top right
 */
export const toastTopRight: Variants = {
  hidden: {
    opacity: 0,
    x: 50,
    y: 0,
  },
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    transition: SPRINGS.stiff,
  },
  exit: {
    opacity: 0,
    x: 50,
    transition: { duration: DURATIONS.fast },
  },
};

/**
 * Toast from bottom
 */
export const toastBottom: Variants = {
  hidden: {
    opacity: 0,
    y: 50,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: SPRINGS.stiff,
  },
  exit: {
    opacity: 0,
    y: 20,
    transition: { duration: DURATIONS.fast },
  },
};

// =============================================================================
// INTERACTIVE ELEMENT VARIANTS
// =============================================================================

/**
 * Card hover/tap states
 */
export const cardInteraction = {
  rest: {
    scale: 1,
    boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
  },
  hover: {
    scale: 1.02,
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    transition: SPRINGS.stiff,
  },
  tap: {
    scale: 0.98,
    transition: { duration: DURATIONS.instant },
  },
};

/**
 * Button hover/tap states
 */
export const buttonInteraction = {
  rest: { scale: 1 },
  hover: {
    scale: 1.05,
    transition: SPRINGS.quick,
  },
  tap: {
    scale: 0.95,
    transition: { duration: DURATIONS.instant },
  },
};

/**
 * Subtle button interaction
 */
export const buttonSubtle = {
  rest: { scale: 1 },
  hover: {
    scale: 1.02,
    transition: SPRINGS.quick,
  },
  tap: {
    scale: 0.98,
    transition: { duration: DURATIONS.instant },
  },
};

/**
 * Icon button interaction
 */
export const iconInteraction = {
  rest: { scale: 1, rotate: 0 },
  hover: {
    scale: 1.1,
    transition: SPRINGS.stiff,
  },
  tap: {
    scale: 0.9,
    transition: { duration: DURATIONS.instant },
  },
};

// =============================================================================
// SCROLL REVEAL VARIANTS
// =============================================================================

/**
 * Scroll reveal - fade up
 */
export const scrollReveal: Variants = {
  hidden: {
    opacity: 0,
    y: 50,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.slow,
      ease: EASINGS.easeOut,
    },
  },
};

/**
 * Scroll reveal - fade in from left
 */
export const scrollRevealLeft: Variants = {
  hidden: {
    opacity: 0,
    x: -50,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: DURATIONS.slow,
      ease: EASINGS.easeOut,
    },
  },
};

/**
 * Scroll reveal - fade in from right
 */
export const scrollRevealRight: Variants = {
  hidden: {
    opacity: 0,
    x: 50,
  },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: DURATIONS.slow,
      ease: EASINGS.easeOut,
    },
  },
};

/**
 * Scroll reveal with scale
 */
export const scrollRevealScale: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.9,
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: DURATIONS.slow,
      ease: EASINGS.easeOut,
    },
  },
};

// =============================================================================
// UTILITY FUNCTION - CREATE CUSTOM VARIANTS
// =============================================================================

/**
 * Create custom fade variant with options
 */
export function createFadeVariant(options?: {
  y?: number;
  x?: number;
  duration?: number;
  delay?: number;
}): Variants {
  const { y = 0, x = 0, duration = DURATIONS.normal, delay = 0 } = options || {};

  return {
    hidden: {
      opacity: 0,
      y,
      x,
    },
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
      transition: {
        duration,
        delay,
        ease: EASINGS.easeOut,
      },
    },
    exit: {
      opacity: 0,
      y,
      x,
    },
  };
}

/**
 * Create stagger container with custom timing
 */
export function createStaggerContainer(
  staggerDelay: number = STAGGER.default,
  childDelay: number = 0.1
): Variants {
  return {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: staggerDelay,
        delayChildren: childDelay,
      },
    },
  };
}

// =============================================================================
// TRANSITION HELPER
// =============================================================================

/**
 * Merge custom transition with variant transition
 */
export function withTransition(
  variants: Variants,
  customTransition: Transition
): Variants {
  return {
    ...variants,
    visible: {
      ...(variants.visible as object),
      transition: customTransition,
    },
  };
}
