'use client';

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from 'motion/react';
import {
  useState,
  createContext,
  useContext,
  useId,
  type ReactNode,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DURATIONS, EASINGS } from '@/lib/animations';

/**
 * AnimatedAccordion - Accordion with smooth height animations
 *
 * @example
 * ```tsx
 * <AnimatedAccordion type="single" collapsible>
 *   <AnimatedAccordionItem value="item-1">
 *     <AnimatedAccordionTrigger>Question 1</AnimatedAccordionTrigger>
 *     <AnimatedAccordionContent>Answer 1</AnimatedAccordionContent>
 *   </AnimatedAccordionItem>
 * </AnimatedAccordion>
 * ```
 */

type AccordionType = 'single' | 'multiple';

interface AccordionContextValue {
  type: AccordionType;
  value: string[];
  toggle: (itemValue: string) => void;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

function useAccordionContext() {
  const context = useContext(AccordionContext);
  if (!context) {
    throw new Error('Accordion components must be used within AnimatedAccordion');
  }
  return context;
}

interface AccordionItemContextValue {
  value: string;
  isOpen: boolean;
  triggerId: string;
  contentId: string;
}

const AccordionItemContext = createContext<AccordionItemContextValue | null>(null);

function useAccordionItemContext() {
  const context = useContext(AccordionItemContext);
  if (!context) {
    throw new Error('AccordionItem components must be used within AnimatedAccordionItem');
  }
  return context;
}

interface AnimatedAccordionProps {
  children: ReactNode;
  className?: string;
  /**
   * Whether only one item can be open at a time
   * @default 'single'
   */
  type?: AccordionType;
  /**
   * Default open items
   */
  defaultValue?: string | string[];
  /**
   * Controlled value
   */
  value?: string | string[];
  /**
   * Callback when value changes
   */
  onValueChange?: (value: string | string[]) => void;
  /**
   * Allow closing all items (only for type="single")
   * @default false
   */
  collapsible?: boolean;
}

export function AnimatedAccordion({
  children,
  className,
  type = 'single',
  defaultValue,
  value: controlledValue,
  onValueChange,
  collapsible = false,
}: AnimatedAccordionProps) {
  const normalizeValue = (val?: string | string[]): string[] => {
    if (!val) return [];
    return Array.isArray(val) ? val : [val];
  };

  const [uncontrolledValue, setUncontrolledValue] = useState<string[]>(
    normalizeValue(defaultValue)
  );

  const isControlled = controlledValue !== undefined;
  const value = isControlled
    ? normalizeValue(controlledValue)
    : uncontrolledValue;

  const toggle = (itemValue: string) => {
    let newValue: string[];

    if (type === 'single') {
      if (value.includes(itemValue)) {
        newValue = collapsible ? [] : value;
      } else {
        newValue = [itemValue];
      }
    } else {
      if (value.includes(itemValue)) {
        newValue = value.filter((v) => v !== itemValue);
      } else {
        newValue = [...value, itemValue];
      }
    }

    if (!isControlled) {
      setUncontrolledValue(newValue);
    }

    if (type === 'single') {
      onValueChange?.(newValue[0] || '');
    } else {
      onValueChange?.(newValue);
    }
  };

  return (
    <AccordionContext.Provider value={{ type, value, toggle }}>
      <div className={cn('divide-y divide-border', className)}>
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

interface AnimatedAccordionItemProps {
  children: ReactNode;
  value: string;
  className?: string;
  disabled?: boolean;
}

export function AnimatedAccordionItem({
  children,
  value,
  className,
  disabled = false,
}: AnimatedAccordionItemProps) {
  const { value: openItems } = useAccordionContext();
  const isOpen = openItems.includes(value);
  const id = useId();

  return (
    <AccordionItemContext.Provider
      value={{
        value,
        isOpen,
        triggerId: `accordion-trigger-${id}`,
        contentId: `accordion-content-${id}`,
      }}
    >
      <div
        className={cn(
          'border-b',
          disabled && 'opacity-50 pointer-events-none',
          className
        )}
        data-state={isOpen ? 'open' : 'closed'}
      >
        {children}
      </div>
    </AccordionItemContext.Provider>
  );
}

interface AnimatedAccordionTriggerProps {
  children: ReactNode;
  className?: string;
}

export function AnimatedAccordionTrigger({
  children,
  className,
}: AnimatedAccordionTriggerProps) {
  const { toggle } = useAccordionContext();
  const { value, isOpen, triggerId, contentId } = useAccordionItemContext();
  const prefersReducedMotion = useReducedMotion();

  return (
    <button
      id={triggerId}
      aria-expanded={isOpen}
      aria-controls={contentId}
      onClick={() => toggle(value)}
      className={cn(
        'flex w-full items-center justify-between py-4 text-left font-medium transition-colors',
        'hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      {children}
      {prefersReducedMotion ? (
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      ) : (
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{
            duration: DURATIONS.normal,
            ease: EASINGS.easeOut,
          }}
        >
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </motion.span>
      )}
    </button>
  );
}

interface AnimatedAccordionContentProps {
  children: ReactNode;
  className?: string;
  /**
   * Force mount content (useful for SEO)
   */
  forceMount?: boolean;
}

export function AnimatedAccordionContent({
  children,
  className,
  forceMount = false,
}: AnimatedAccordionContentProps) {
  const { isOpen, triggerId, contentId } = useAccordionItemContext();
  const prefersReducedMotion = useReducedMotion();

  if (forceMount) {
    return (
      <div
        id={contentId}
        role="region"
        aria-labelledby={triggerId}
        hidden={!isOpen}
        className={cn('overflow-hidden', isOpen ? 'block' : 'hidden', className)}
      >
        <div className="pb-4 pt-0">{children}</div>
      </div>
    );
  }

  if (prefersReducedMotion) {
    return isOpen ? (
      <div
        id={contentId}
        role="region"
        aria-labelledby={triggerId}
        className={cn('overflow-hidden', className)}
      >
        <div className="pb-4 pt-0">{children}</div>
      </div>
    ) : null;
  }

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          id={contentId}
          role="region"
          aria-labelledby={triggerId}
          initial={{ height: 0, opacity: 0 }}
          animate={{
            height: 'auto',
            opacity: 1,
            transition: {
              height: {
                duration: DURATIONS.normal,
                ease: EASINGS.easeOut,
              },
              opacity: {
                duration: DURATIONS.fast,
                delay: 0.1,
              },
            },
          }}
          exit={{
            height: 0,
            opacity: 0,
            transition: {
              height: {
                duration: DURATIONS.normal,
                ease: EASINGS.easeIn,
              },
              opacity: {
                duration: DURATIONS.fast,
              },
            },
          }}
          className={cn('overflow-hidden', className)}
        >
          <div className="pb-4 pt-0">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * FAQAccordion - Pre-styled FAQ accordion
 *
 * @example
 * ```tsx
 * <FAQAccordion
 *   items={[
 *     { question: 'What is...?', answer: 'It is...' },
 *     { question: 'How do I...?', answer: 'You can...' },
 *   ]}
 * />
 * ```
 */
interface FAQItem {
  question: string;
  answer: ReactNode;
}

interface FAQAccordionProps {
  items: FAQItem[];
  className?: string;
  /**
   * Allow multiple items to be open
   * @default false
   */
  allowMultiple?: boolean;
}

export function FAQAccordion({
  items,
  className,
  allowMultiple = false,
}: FAQAccordionProps) {
  return (
    <AnimatedAccordion
      type={allowMultiple ? 'multiple' : 'single'}
      collapsible
      className={className}
    >
      {items.map((item, index) => (
        <AnimatedAccordionItem key={index} value={`faq-${index}`}>
          <AnimatedAccordionTrigger className="text-base">
            {item.question}
          </AnimatedAccordionTrigger>
          <AnimatedAccordionContent>
            <div className="text-muted-foreground">{item.answer}</div>
          </AnimatedAccordionContent>
        </AnimatedAccordionItem>
      ))}
    </AnimatedAccordion>
  );
}

/**
 * CollapsibleSection - Simple collapsible section
 *
 * @example
 * ```tsx
 * <CollapsibleSection title="Advanced Settings" defaultOpen={false}>
 *   <SettingsForm />
 * </CollapsibleSection>
 * ```
 */
interface CollapsibleSectionProps {
  children: ReactNode;
  title: ReactNode;
  className?: string;
  /**
   * Whether section is open by default
   * @default true
   */
  defaultOpen?: boolean;
  /**
   * Controlled open state
   */
  open?: boolean;
  /**
   * Callback when open state changes
   */
  onOpenChange?: (open: boolean) => void;
}

export function CollapsibleSection({
  children,
  title,
  className,
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
}: CollapsibleSectionProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const prefersReducedMotion = useReducedMotion();
  const id = useId();

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const toggle = () => {
    const newOpen = !isOpen;
    if (!isControlled) {
      setUncontrolledOpen(newOpen);
    }
    onOpenChange?.(newOpen);
  };

  return (
    <div className={cn('rounded-lg border', className)}>
      <button
        id={`section-trigger-${id}`}
        aria-expanded={isOpen}
        aria-controls={`section-content-${id}`}
        onClick={toggle}
        className={cn(
          'flex w-full items-center justify-between p-4 text-left font-medium',
          'hover:bg-muted/50 transition-colors rounded-t-lg',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
        )}
      >
        {title}
        {prefersReducedMotion ? (
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-muted-foreground',
              isOpen && 'rotate-180'
            )}
          />
        ) : (
          <motion.span
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{
              duration: DURATIONS.normal,
              ease: EASINGS.easeOut,
            }}
          >
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </motion.span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={`section-content-${id}`}
            role="region"
            aria-labelledby={`section-trigger-${id}`}
            initial={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
            animate={{
              height: 'auto',
              opacity: 1,
              transition: {
                height: { duration: DURATIONS.normal, ease: EASINGS.easeOut },
                opacity: { duration: DURATIONS.fast, delay: 0.1 },
              },
            }}
            exit={
              prefersReducedMotion
                ? undefined
                : {
                    height: 0,
                    opacity: 0,
                    transition: {
                      height: { duration: DURATIONS.normal, ease: EASINGS.easeIn },
                      opacity: { duration: DURATIONS.fast },
                    },
                  }
            }
            className="overflow-hidden"
          >
            <div className="border-t p-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
