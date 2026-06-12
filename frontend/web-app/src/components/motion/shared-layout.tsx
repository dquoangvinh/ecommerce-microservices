'use client';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
  LayoutGroup,
} from 'motion/react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS, DURATIONS, EASINGS } from '@/lib/animations';

/**
 * SharedLayoutProvider - Provider for shared layout animations across components
 *
 * @example
 * ```tsx
 * // In layout.tsx
 * <SharedLayoutProvider>
 *   {children}
 * </SharedLayoutProvider>
 *
 * // In product listing
 * <SharedLayoutCard layoutId={`product-${id}`}>
 *   <ProductCard />
 * </SharedLayoutCard>
 *
 * // In product detail
 * <SharedLayoutCard layoutId={`product-${id}`}>
 *   <ProductDetail />
 * </SharedLayoutCard>
 * ```
 */
interface SharedLayoutContextValue {
  activeId: string | null;
  setActiveId: (id: string | null) => void;
}

const SharedLayoutContext = createContext<SharedLayoutContextValue | null>(null);

export function useSharedLayout() {
  const context = useContext(SharedLayoutContext);
  if (!context) {
    throw new Error('useSharedLayout must be used within SharedLayoutProvider');
  }
  return context;
}

interface SharedLayoutProviderProps {
  children: ReactNode;
}

export function SharedLayoutProvider({ children }: SharedLayoutProviderProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  return (
    <SharedLayoutContext.Provider value={{ activeId, setActiveId }}>
      <LayoutGroup>{children}</LayoutGroup>
    </SharedLayoutContext.Provider>
  );
}

/**
 * SharedLayoutCard - Card that can transition to expanded view
 *
 * @example
 * ```tsx
 * <SharedLayoutCard
 *   layoutId="product-123"
 *   className="rounded-lg overflow-hidden"
 * >
 *   <Image ... />
 *   <ProductInfo />
 * </SharedLayoutCard>
 * ```
 */
interface SharedLayoutCardProps {
  children: ReactNode;
  layoutId: string;
  className?: string;
  /**
   * Called when the card is clicked to expand
   */
  onClick?: () => void;
}

export function SharedLayoutCard({
  children,
  layoutId,
  className,
  onClick,
}: SharedLayoutCardProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className} onClick={onClick}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      layoutId={layoutId}
      className={className}
      onClick={onClick}
      transition={SPRINGS.stiff}
    >
      {children}
    </motion.div>
  );
}

/**
 * SharedLayoutImage - Image that animates between card and detail views
 *
 * @example
 * ```tsx
 * <SharedLayoutImage layoutId={`image-${productId}`}>
 *   <Image src={...} alt={...} />
 * </SharedLayoutImage>
 * ```
 */
interface SharedLayoutImageProps {
  children: ReactNode;
  layoutId: string;
  className?: string;
}

export function SharedLayoutImage({
  children,
  layoutId,
  className,
}: SharedLayoutImageProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      layoutId={layoutId}
      className={className}
      transition={SPRINGS.stiff}
    >
      {children}
    </motion.div>
  );
}

/**
 * ExpandableCard - Card that expands into a modal/overlay
 *
 * @example
 * ```tsx
 * function ProductGrid() {
 *   const [selectedId, setSelectedId] = useState<string | null>(null);
 *
 *   return (
 *     <>
 *       {products.map(product => (
 *         <ExpandableCard
 *           key={product.id}
 *           layoutId={product.id}
 *           isExpanded={selectedId === product.id}
 *           onExpand={() => setSelectedId(product.id)}
 *           onCollapse={() => setSelectedId(null)}
 *           collapsedContent={<ProductCard product={product} />}
 *           expandedContent={<ProductDetail product={product} />}
 *         />
 *       ))}
 *     </>
 *   );
 * }
 * ```
 */
interface ExpandableCardProps {
  layoutId: string;
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  collapsedContent: ReactNode;
  expandedContent: ReactNode;
  className?: string;
  expandedClassName?: string;
}

export function ExpandableCard({
  layoutId,
  isExpanded,
  onExpand,
  onCollapse,
  collapsedContent,
  expandedContent,
  className,
  expandedClassName,
}: ExpandableCardProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <>
        <div className={className} onClick={onExpand}>
          {collapsedContent}
        </div>
        {isExpanded && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={onCollapse}
            />
            <div className={cn('relative z-10 max-h-[90vh] overflow-auto', expandedClassName)}>
              {expandedContent}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {/* Collapsed card */}
      <motion.div
        layoutId={layoutId}
        className={cn(className, isExpanded && 'invisible')}
        onClick={onExpand}
        transition={SPRINGS.stiff}
      >
        {collapsedContent}
      </motion.div>

      {/* Expanded overlay */}
      <AnimatePresence>
        {isExpanded && (
          <>
            {/* Backdrop */}
            <motion.div
              className="fixed inset-0 z-50 bg-black/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: DURATIONS.normal }}
              onClick={onCollapse}
            />

            {/* Expanded content */}
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <motion.div
                layoutId={layoutId}
                className={cn(
                  'pointer-events-auto max-h-[90vh] overflow-auto',
                  expandedClassName
                )}
                transition={SPRINGS.stiff}
              >
                {expandedContent}
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * SharedLayoutList - List with animated item transitions
 *
 * @example
 * ```tsx
 * <SharedLayoutList
 *   items={products}
 *   keyExtractor={(p) => p.id}
 *   renderItem={(product) => (
 *     <ProductCard product={product} />
 *   )}
 * />
 * ```
 */
interface SharedLayoutListProps<T> {
  items: T[];
  keyExtractor: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
  itemClassName?: string;
}

export function SharedLayoutList<T>({
  items,
  keyExtractor,
  renderItem,
  className,
  itemClassName,
}: SharedLayoutListProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className}>
        {items.map((item, index) => (
          <div key={keyExtractor(item)} className={itemClassName}>
            {renderItem(item, index)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <LayoutGroup>
      <div className={className}>
        <AnimatePresence mode="popLayout">
          {items.map((item, index) => (
            <motion.div
              key={keyExtractor(item)}
              layout
              layoutId={keyExtractor(item)}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={SPRINGS.stiff}
              className={itemClassName}
            >
              {renderItem(item, index)}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}

/**
 * AnimatedSwitch - Animate between two states with shared layout
 *
 * @example
 * ```tsx
 * <AnimatedSwitch
 *   condition={isLoggedIn}
 *   first={<LoginButton />}
 *   second={<UserMenu />}
 * />
 * ```
 */
interface AnimatedSwitchProps {
  condition: boolean;
  first: ReactNode;
  second: ReactNode;
  className?: string;
}

export function AnimatedSwitch({
  condition,
  first,
  second,
  className,
}: AnimatedSwitchProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{condition ? second : first}</div>;
  }

  return (
    <div className={cn('relative', className)}>
      <AnimatePresence mode="wait">
        {condition ? (
          <motion.div
            key="second"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{
              duration: DURATIONS.normal,
              ease: EASINGS.easeOut,
            }}
          >
            {second}
          </motion.div>
        ) : (
          <motion.div
            key="first"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{
              duration: DURATIONS.normal,
              ease: EASINGS.easeOut,
            }}
          >
            {first}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * MorphingCard - Card that morphs into different shapes
 *
 * @example
 * ```tsx
 * <MorphingCard
 *   isExpanded={isExpanded}
 *   collapsedSize={{ width: 200, height: 150 }}
 *   expandedSize={{ width: 400, height: 500 }}
 * >
 *   <CardContent />
 * </MorphingCard>
 * ```
 */
interface MorphingCardProps {
  children: ReactNode;
  isExpanded: boolean;
  collapsedSize: { width: number; height: number };
  expandedSize: { width: number; height: number };
  className?: string;
  onClick?: () => void;
}

export function MorphingCard({
  children,
  isExpanded,
  collapsedSize,
  expandedSize,
  className,
  onClick,
}: MorphingCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const size = isExpanded ? expandedSize : collapsedSize;

  if (prefersReducedMotion) {
    return (
      <div
        className={className}
        style={{ width: size.width, height: size.height }}
        onClick={onClick}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      animate={{
        width: size.width,
        height: size.height,
      }}
      transition={SPRINGS.stiff}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
}
