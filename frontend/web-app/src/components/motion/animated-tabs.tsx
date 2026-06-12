'use client';

import { motion, AnimatePresence, useReducedMotion, LayoutGroup } from 'motion/react';
import { useState, createContext, useContext, useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SPRINGS, DURATIONS, EASINGS } from '@/lib/animations';

/**
 * AnimatedTabs - Tabs with animated indicator and content transitions
 *
 * @example
 * ```tsx
 * <AnimatedTabs defaultValue="tab1">
 *   <AnimatedTabsList>
 *     <AnimatedTabsTrigger value="tab1">Tab 1</AnimatedTabsTrigger>
 *     <AnimatedTabsTrigger value="tab2">Tab 2</AnimatedTabsTrigger>
 *   </AnimatedTabsList>
 *   <AnimatedTabsContent value="tab1">Content 1</AnimatedTabsContent>
 *   <AnimatedTabsContent value="tab2">Content 2</AnimatedTabsContent>
 * </AnimatedTabs>
 * ```
 */

interface TabsContextValue {
  value: string;
  setValue: (value: string) => void;
  layoutId: string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error('AnimatedTabs components must be used within AnimatedTabs');
  }
  return context;
}

interface AnimatedTabsProps {
  children: ReactNode;
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export function AnimatedTabs({
  children,
  defaultValue,
  value: controlledValue,
  onValueChange,
  className,
}: AnimatedTabsProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const layoutId = useId();

  const isControlled = controlledValue !== undefined;
  const value = isControlled ? controlledValue : uncontrolledValue;

  const setValue = (newValue: string) => {
    if (!isControlled) {
      setUncontrolledValue(newValue);
    }
    onValueChange?.(newValue);
  };

  return (
    <TabsContext.Provider value={{ value, setValue, layoutId }}>
      <LayoutGroup>
        <div className={cn('flex flex-col gap-4', className)}>
          {children}
        </div>
      </LayoutGroup>
    </TabsContext.Provider>
  );
}

interface AnimatedTabsListProps {
  children: ReactNode;
  className?: string;
  /**
   * Visual style of the tab list
   * @default 'pills'
   */
  variant?: 'pills' | 'underline' | 'bordered';
}

export function AnimatedTabsList({
  children,
  className,
  variant = 'pills',
}: AnimatedTabsListProps) {
  const variantStyles = {
    pills: 'inline-flex h-10 items-center justify-center rounded-lg bg-muted p-1',
    underline: 'inline-flex h-10 items-center border-b',
    bordered: 'inline-flex h-10 items-center gap-2',
  };

  return (
    <div
      role="tablist"
      className={cn(variantStyles[variant], className)}
    >
      {children}
    </div>
  );
}

interface AnimatedTabsTriggerProps {
  children: ReactNode;
  value: string;
  className?: string;
  disabled?: boolean;
}

export function AnimatedTabsTrigger({
  children,
  value,
  className,
  disabled = false,
}: AnimatedTabsTriggerProps) {
  const { value: selectedValue, setValue, layoutId } = useTabsContext();
  const isSelected = selectedValue === value;
  const prefersReducedMotion = useReducedMotion();

  const handleClick = () => {
    if (!disabled) {
      setValue(value);
    }
  };

  return (
    <button
      role="tab"
      aria-selected={isSelected}
      aria-controls={`panel-${value}`}
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        'relative inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-50',
        isSelected
          ? 'text-foreground'
          : 'text-muted-foreground hover:text-foreground',
        className
      )}
    >
      {/* Animated background indicator */}
      {isSelected && !prefersReducedMotion && (
        <motion.span
          layoutId={`tab-indicator-${layoutId}`}
          className="absolute inset-0 z-0 rounded-md bg-background shadow-sm"
          transition={SPRINGS.stiff}
        />
      )}
      {isSelected && prefersReducedMotion && (
        <span className="absolute inset-0 z-0 rounded-md bg-background shadow-sm" />
      )}
      <span className="relative z-10">{children}</span>
    </button>
  );
}

interface AnimatedTabsContentProps {
  children: ReactNode;
  value: string;
  className?: string;
  /**
   * Animation direction
   * @default 'horizontal'
   */
  direction?: 'horizontal' | 'vertical' | 'fade';
  /**
   * Force mount (useful for SEO or forms)
   * @default false
   */
  forceMount?: boolean;
}

export function AnimatedTabsContent({
  children,
  value,
  className,
  direction = 'horizontal',
  forceMount = false,
}: AnimatedTabsContentProps) {
  const { value: selectedValue } = useTabsContext();
  const isSelected = selectedValue === value;
  const prefersReducedMotion = useReducedMotion();

  const variants = {
    horizontal: {
      initial: { opacity: 0, x: 20 },
      animate: { opacity: 1, x: 0 },
      exit: { opacity: 0, x: -20 },
    },
    vertical: {
      initial: { opacity: 0, y: 10 },
      animate: { opacity: 1, y: 0 },
      exit: { opacity: 0, y: -10 },
    },
    fade: {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
    },
  };

  const selectedVariant = variants[direction];

  if (forceMount) {
    return (
      <div
        role="tabpanel"
        id={`panel-${value}`}
        hidden={!isSelected}
        className={cn(isSelected ? 'block' : 'hidden', className)}
      >
        {children}
      </div>
    );
  }

  if (prefersReducedMotion) {
    return isSelected ? (
      <div role="tabpanel" id={`panel-${value}`} className={className}>
        {children}
      </div>
    ) : null;
  }

  return (
    <AnimatePresence mode="wait">
      {isSelected && (
        <motion.div
          role="tabpanel"
          id={`panel-${value}`}
          key={value}
          initial={selectedVariant.initial}
          animate={selectedVariant.animate}
          exit={selectedVariant.exit}
          transition={{
            duration: DURATIONS.normal,
            ease: EASINGS.easeOut,
          }}
          className={className}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * UnderlineTabs - Tabs with animated underline indicator
 *
 * @example
 * ```tsx
 * <UnderlineTabs
 *   tabs={[
 *     { value: 'overview', label: 'Overview', content: <Overview /> },
 *     { value: 'features', label: 'Features', content: <Features /> },
 *   ]}
 *   defaultValue="overview"
 * />
 * ```
 */
interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

interface UnderlineTabsProps {
  tabs: TabItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  tabsClassName?: string;
  contentClassName?: string;
}

export function UnderlineTabs({
  tabs,
  defaultValue,
  value: controlledValue,
  onValueChange,
  className,
  tabsClassName,
  contentClassName,
}: UnderlineTabsProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(
    defaultValue || tabs[0]?.value || ''
  );
  const layoutId = useId();
  const prefersReducedMotion = useReducedMotion();

  const isControlled = controlledValue !== undefined;
  const value = isControlled ? controlledValue : uncontrolledValue;

  const setValue = (newValue: string) => {
    if (!isControlled) {
      setUncontrolledValue(newValue);
    }
    onValueChange?.(newValue);
  };

  const activeTab = tabs.find((tab) => tab.value === value);

  return (
    <div className={cn('flex flex-col', className)}>
      {/* Tab List */}
      <div
        role="tablist"
        className={cn(
          'flex items-center border-b',
          tabsClassName
        )}
      >
        {tabs.map((tab) => {
          const isActive = tab.value === value;

          return (
            <button
              key={tab.value}
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${tab.value}`}
              disabled={tab.disabled}
              onClick={() => setValue(tab.value)}
              className={cn(
                'relative px-4 py-2 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                'disabled:pointer-events-none disabled:opacity-50',
                isActive
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
              {/* Animated underline */}
              {isActive && !prefersReducedMotion && (
                <motion.span
                  layoutId={`underline-${layoutId}`}
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={SPRINGS.stiff}
                />
              )}
              {isActive && prefersReducedMotion && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className={cn('mt-4', contentClassName)}>
        <AnimatePresence mode="wait">
          {activeTab && (
            <motion.div
              key={activeTab.value}
              role="tabpanel"
              id={`panel-${activeTab.value}`}
              initial={prefersReducedMotion ? undefined : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
              transition={{
                duration: DURATIONS.normal,
                ease: EASINGS.easeOut,
              }}
            >
              {activeTab.content}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * SegmentedControl - iOS-style segmented control
 *
 * @example
 * ```tsx
 * <SegmentedControl
 *   options={[
 *     { value: 'day', label: 'Day' },
 *     { value: 'week', label: 'Week' },
 *     { value: 'month', label: 'Month' },
 *   ]}
 *   value={period}
 *   onChange={setPeriod}
 * />
 * ```
 */
interface SegmentedControlOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

interface SegmentedControlProps {
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps) {
  const layoutId = useId();
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      role="radiogroup"
      className={cn(
        'inline-flex h-9 items-center rounded-lg bg-muted p-1',
        className
      )}
    >
      {options.map((option) => {
        const isSelected = option.value === value;

        return (
          <button
            key={option.value}
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative inline-flex h-7 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              'disabled:pointer-events-none disabled:opacity-50',
              isSelected
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {isSelected && !prefersReducedMotion && (
              <motion.span
                layoutId={`segment-${layoutId}`}
                className="absolute inset-0 z-0 rounded-md bg-background shadow-sm"
                transition={SPRINGS.stiff}
              />
            )}
            {isSelected && prefersReducedMotion && (
              <span className="absolute inset-0 z-0 rounded-md bg-background shadow-sm" />
            )}
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
