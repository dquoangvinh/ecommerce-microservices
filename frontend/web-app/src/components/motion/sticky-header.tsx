'use client';

import {
  motion,
  useScroll,
  useMotionValueEvent,
  useReducedMotion,
  AnimatePresence,
} from 'motion/react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS } from '@/lib/animations';

/**
 * StickyHeader - Header that hides on scroll down and shows on scroll up
 *
 * @example
 * ```tsx
 * <StickyHeader>
 *   <nav className="flex items-center justify-between p-4">
 *     <Logo />
 *     <Navigation />
 *   </nav>
 * </StickyHeader>
 * ```
 */
interface StickyHeaderProps {
  children: ReactNode;
  className?: string;
  /**
   * Scroll threshold before header starts hiding (in pixels)
   * @default 100
   */
  threshold?: number;
  /**
   * Whether to show background blur when scrolled
   * @default true
   */
  showBackdrop?: boolean;
  /**
   * Height of the header (for animation calculations)
   * @default 64
   */
  height?: number;
  /**
   * Disable hide on scroll behavior
   * @default false
   */
  alwaysVisible?: boolean;
}

export function StickyHeader({
  children,
  className,
  threshold = 100,
  showBackdrop = true,
  height = 64,
  alwaysVisible = false,
}: StickyHeaderProps) {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();
  const prefersReducedMotion = useReducedMotion();

  useMotionValueEvent(scrollY, 'change', (current) => {
    const previous = scrollY.getPrevious() ?? 0;
    const diff = current - previous;

    // Track if user has scrolled past threshold
    setScrolled(current > threshold);

    if (alwaysVisible) return;

    // Only hide if past threshold and scrolling down
    if (current > threshold) {
      // Scrolling down
      if (diff > 0 && current > threshold * 2) {
        setHidden(true);
      }
      // Scrolling up
      else if (diff < -5) {
        setHidden(false);
      }
    } else {
      setHidden(false);
    }
  });

  if (prefersReducedMotion) {
    return (
      <header
        className={cn(
          'sticky top-0 z-50 w-full',
          scrolled && showBackdrop && 'border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60',
          className
        )}
        style={{ height }}
      >
        {children}
      </header>
    );
  }

  return (
    <motion.header
      className={cn(
        'sticky top-0 z-50 w-full',
        showBackdrop && 'transition-colors duration-300',
        scrolled && showBackdrop && 'border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60',
        className
      )}
      initial={{ y: 0 }}
      animate={{
        y: hidden ? -height : 0,
      }}
      transition={SPRINGS.stiff}
      style={{ height }}
    >
      {children}
    </motion.header>
  );
}

/**
 * useScrollDirection - Hook to detect scroll direction
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { direction, scrollY, isScrolled } = useScrollDirection();
 *
 *   return (
 *     <header className={direction === 'up' ? 'visible' : 'hidden'}>
 *       Navigation
 *     </header>
 *   );
 * }
 * ```
 */
interface UseScrollDirectionOptions {
  threshold?: number;
  initialDirection?: 'up' | 'down';
}

export function useScrollDirection(options: UseScrollDirectionOptions = {}) {
  const { threshold = 10, initialDirection = 'up' } = options;
  const [direction, setDirection] = useState<'up' | 'down'>(initialDirection);
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (current) => {
    const previous = scrollY.getPrevious() ?? 0;
    const diff = current - previous;

    setIsScrolled(current > threshold);

    if (Math.abs(diff) > 5) {
      setDirection(diff > 0 ? 'down' : 'up');
    }
  });

  return {
    direction,
    scrollY,
    isScrolled,
  };
}

/**
 * ScrollProgressBar - Progress bar that shows scroll progress
 *
 * @example
 * ```tsx
 * <ScrollProgressBar className="fixed top-0 left-0 right-0" />
 * ```
 */
interface ScrollProgressBarProps {
  className?: string;
  /**
   * Color of the progress bar
   * @default 'hsl(var(--primary))'
   */
  color?: string;
  /**
   * Height of the progress bar
   * @default 3
   */
  height?: number;
  /**
   * Position of the progress bar
   * @default 'top'
   */
  position?: 'top' | 'bottom';
}

export function ScrollProgressBar({
  className,
  color = 'hsl(var(--primary))',
  height = 3,
  position = 'top',
}: ScrollProgressBarProps) {
  const { scrollYProgress } = useScroll();
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return null;
  }

  return (
    <motion.div
      className={cn(
        'fixed left-0 right-0 z-[60] origin-left',
        position === 'top' ? 'top-0' : 'bottom-0',
        className
      )}
      style={{
        scaleX: scrollYProgress,
        height,
        backgroundColor: color,
      }}
    />
  );
}

/**
 * ScrollIndicator - Bouncing arrow to indicate scroll
 *
 * @example
 * ```tsx
 * <ScrollIndicator className="absolute bottom-8 left-1/2 -translate-x-1/2" />
 * ```
 */
interface ScrollIndicatorProps {
  className?: string;
  /**
   * Whether to hide after user starts scrolling
   * @default true
   */
  hideOnScroll?: boolean;
}

export function ScrollIndicator({
  className,
  hideOnScroll = true,
}: ScrollIndicatorProps) {
  const [visible, setVisible] = useState(true);
  const { scrollY } = useScroll();
  const prefersReducedMotion = useReducedMotion();

  useMotionValueEvent(scrollY, 'change', (current) => {
    if (hideOnScroll && current > 50) {
      setVisible(false);
    } else if (current <= 50) {
      setVisible(true);
    }
  });

  if (prefersReducedMotion) {
    return (
      <div className={cn('flex flex-col items-center gap-2', className)}>
        <span className="text-sm text-muted-foreground">Scroll</span>
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-muted-foreground"
        >
          <path d="M12 5v14M5 12l7 7 7-7" />
        </svg>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={cn('flex flex-col items-center gap-2', className)}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.3 }}
        >
          <span className="text-sm text-muted-foreground">Scroll</span>
          <motion.svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-muted-foreground"
            animate={{ y: [0, 8, 0] }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <path d="M12 5v14M5 12l7 7 7-7" />
          </motion.svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * ScrollToTop - Button that appears after scrolling and scrolls to top
 *
 * @example
 * ```tsx
 * <ScrollToTop className="fixed bottom-8 right-8" />
 * ```
 */
interface ScrollToTopProps {
  className?: string;
  /**
   * Scroll threshold before button appears (in pixels)
   * @default 300
   */
  threshold?: number;
}

export function ScrollToTop({
  className,
  threshold = 300,
}: ScrollToTopProps) {
  const [visible, setVisible] = useState(false);
  const { scrollY } = useScroll();
  const prefersReducedMotion = useReducedMotion();

  useMotionValueEvent(scrollY, 'change', (current) => {
    setVisible(current > threshold);
  });

  const handleClick = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  if (prefersReducedMotion) {
    return visible ? (
      <button
        onClick={handleClick}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg',
          className
        )}
        aria-label="Scroll to top"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    ) : null;
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          onClick={handleClick}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg',
            className
          )}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          transition={SPRINGS.stiff}
          aria-label="Scroll to top"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
