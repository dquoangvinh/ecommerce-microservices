'use client';

import { motion, useScroll, useTransform, useSpring, useReducedMotion } from 'motion/react';
import { useRef, type ReactNode, type CSSProperties } from 'react';

/**
 * Parallax - Create parallax scrolling effects
 *
 * @example
 * ```tsx
 * <Parallax speed={0.5}>
 *   <img src="/hero.jpg" alt="Hero" />
 * </Parallax>
 *
 * <Parallax speed={-0.3} direction="horizontal">
 *   <div>Moving left on scroll</div>
 * </Parallax>
 * ```
 */
interface ParallaxProps {
  children: ReactNode;
  className?: string;
  /**
   * Speed multiplier for the parallax effect
   * - Positive values: element moves slower than scroll (stays behind)
   * - Negative values: element moves faster than scroll (comes forward)
   * @default 0.5
   */
  speed?: number;
  /**
   * Direction of parallax movement
   * @default 'vertical'
   */
  direction?: 'vertical' | 'horizontal';
  /**
   * Enable spring physics for smoother motion
   * @default true
   */
  smooth?: boolean;
  /**
   * Custom style to merge with parallax transform
   */
  style?: CSSProperties;
}

export function Parallax({
  children,
  className,
  speed = 0.5,
  direction = 'vertical',
  smooth = true,
  style,
}: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  // Calculate movement range based on speed
  const range = 100 * speed;

  // Transform scroll progress to movement
  const rawY = useTransform(scrollYProgress, [0, 1], [-range, range]);
  const rawX = useTransform(scrollYProgress, [0, 1], [-range, range]);

  // Apply spring smoothing if enabled
  const springConfig = { stiffness: 100, damping: 30, restDelta: 0.001 };
  const y = smooth ? useSpring(rawY, springConfig) : rawY;
  const x = smooth ? useSpring(rawX, springConfig) : rawX;

  if (prefersReducedMotion) {
    return (
      <div ref={ref} className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <div ref={ref} className={className} style={{ overflow: 'hidden', ...style }}>
      <motion.div
        style={{
          y: direction === 'vertical' ? y : 0,
          x: direction === 'horizontal' ? x : 0,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * ParallaxLayer - Multiple layers with different speeds for depth effect
 *
 * @example
 * ```tsx
 * <ParallaxContainer className="h-screen relative">
 *   <ParallaxLayer speed={0.2} className="absolute inset-0">
 *     <img src="/bg-far.jpg" className="w-full h-full object-cover" />
 *   </ParallaxLayer>
 *   <ParallaxLayer speed={0.5} className="absolute inset-0">
 *     <img src="/bg-mid.jpg" className="w-full h-full object-cover" />
 *   </ParallaxLayer>
 *   <ParallaxLayer speed={0.8} className="absolute inset-0">
 *     <img src="/bg-near.jpg" className="w-full h-full object-cover" />
 *   </ParallaxLayer>
 * </ParallaxContainer>
 * ```
 */
interface ParallaxLayerProps {
  children: ReactNode;
  className?: string;
  /**
   * Speed multiplier (0 = static, 1 = moves with scroll, <1 = slower, >1 = faster)
   */
  speed?: number;
  /**
   * Z-index for layering
   */
  zIndex?: number;
}

export function ParallaxLayer({
  children,
  className,
  speed = 0.5,
  zIndex = 0,
}: ParallaxLayerProps) {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();

  const range = 200 * (1 - speed);
  const y = useTransform(scrollYProgress, [0, 1], [0, range]);
  const smoothY = useSpring(y, { stiffness: 100, damping: 30 });

  if (prefersReducedMotion) {
    return (
      <div className={className} style={{ zIndex }}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      style={{
        y: smoothY,
        zIndex,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * ParallaxHero - Pre-configured hero section with parallax background
 *
 * @example
 * ```tsx
 * <ParallaxHero
 *   backgroundImage="/hero-bg.jpg"
 *   overlayOpacity={0.4}
 *   className="min-h-screen"
 * >
 *   <h1>Welcome to Our Store</h1>
 *   <p>Find amazing products</p>
 * </ParallaxHero>
 * ```
 */
interface ParallaxHeroProps {
  children: ReactNode;
  className?: string;
  /**
   * Background image URL
   */
  backgroundImage?: string;
  /**
   * Background gradient (used if no image)
   */
  backgroundGradient?: string;
  /**
   * Dark overlay opacity (0-1)
   * @default 0.3
   */
  overlayOpacity?: number;
  /**
   * Parallax speed for background
   * @default 0.3
   */
  backgroundSpeed?: number;
  /**
   * Parallax speed for content (set to 0 for static content)
   * @default 0
   */
  contentSpeed?: number;
}

export function ParallaxHero({
  children,
  className,
  backgroundImage,
  backgroundGradient = 'linear-gradient(to bottom, #1a1a2e, #16213e)',
  overlayOpacity = 0.3,
  backgroundSpeed = 0.3,
  contentSpeed = 0,
}: ParallaxHeroProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', `${50 * backgroundSpeed}%`]);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', `${100 * contentSpeed}%`]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const smoothBgY = useSpring(bgY, { stiffness: 100, damping: 30 });
  const smoothContentY = useSpring(contentY, { stiffness: 100, damping: 30 });

  if (prefersReducedMotion) {
    return (
      <div
        ref={ref}
        className={className}
        style={{
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: backgroundImage
              ? `url(${backgroundImage}) center/cover no-repeat`
              : backgroundGradient,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: `rgba(0, 0, 0, ${overlayOpacity})`,
          }}
        />
        <div style={{ position: 'relative', zIndex: 10 }}>{children}</div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={className}
      style={{
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Parallax Background */}
      <motion.div
        style={{
          position: 'absolute',
          inset: '-20%',
          y: smoothBgY,
          background: backgroundImage
            ? `url(${backgroundImage}) center/cover no-repeat`
            : backgroundGradient,
        }}
      />

      {/* Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: `rgba(0, 0, 0, ${overlayOpacity})`,
        }}
      />

      {/* Content */}
      <motion.div
        style={{
          position: 'relative',
          zIndex: 10,
          y: smoothContentY,
          opacity,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * useParallax - Hook for custom parallax implementations
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { ref, y, opacity, scale } = useParallax({ speed: 0.5 });
 *
 *   return (
 *     <motion.div ref={ref} style={{ y, opacity, scale }}>
 *       Content
 *     </motion.div>
 *   );
 * }
 * ```
 */
interface UseParallaxOptions {
  /**
   * Speed multiplier
   * @default 0.5
   */
  speed?: number;
  /**
   * Enable spring smoothing
   * @default true
   */
  smooth?: boolean;
  /**
   * Include opacity fade
   * @default false
   */
  fadeOut?: boolean;
  /**
   * Include scale effect
   * @default false
   */
  scaleEffect?: boolean;
}

export function useParallax(options: UseParallaxOptions = {}) {
  const { speed = 0.5, smooth = true, fadeOut = false, scaleEffect = false } = options;
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const range = 100 * speed;
  const rawY = useTransform(scrollYProgress, [0, 1], [-range, range]);
  const rawOpacity = useTransform(scrollYProgress, [0, 0.3, 0.7, 1], [0, 1, 1, 0]);
  const rawScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.8, 1, 0.8]);

  const springConfig = { stiffness: 100, damping: 30, restDelta: 0.001 };

  return {
    ref,
    y: smooth ? useSpring(rawY, springConfig) : rawY,
    opacity: fadeOut ? (smooth ? useSpring(rawOpacity, springConfig) : rawOpacity) : undefined,
    scale: scaleEffect ? (smooth ? useSpring(rawScale, springConfig) : rawScale) : undefined,
    scrollProgress: scrollYProgress,
  };
}
