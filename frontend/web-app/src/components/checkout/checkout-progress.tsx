'use client';

import * as React from 'react';
import { Check, MapPin, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CHECKOUT_LABELS, getActiveStepText } from '@/lib/constants/checkout-labels';

/**
 * Checkout step configuration
 */
export interface CheckoutStep {
  /** Step number (1-based) */
  number: number;
  /** Step identifier */
  id: 'address' | 'payment';
  /** Display label */
  label: string;
  /** Step description */
  description: string;
  /** Icon component */
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Default checkout steps configuration
 */
export const CHECKOUT_STEPS: CheckoutStep[] = [
  {
    number: 1,
    id: 'address',
    label: CHECKOUT_LABELS.steps.address.label,
    description: CHECKOUT_LABELS.steps.address.description,
    icon: MapPin,
  },
  {
    number: 2,
    id: 'payment',
    label: CHECKOUT_LABELS.steps.payment.label,
    description: CHECKOUT_LABELS.steps.payment.description,
    icon: CreditCard,
  },
];

export interface CheckoutProgressProps {
  /** Current active step (1-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps?: number;
  /** Custom steps configuration */
  steps?: CheckoutStep[];
  /** Callback when a completed step is clicked */
  onStepClick?: (step: number) => void;
  /** Whether clicking on completed steps is allowed */
  allowStepNavigation?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Show step description on larger screens */
  showDescription?: boolean;
  /** Compact mode for mobile */
  compact?: boolean;
}

/**
 * CheckoutProgress Component
 *
 * Displays a visual progress indicator for the checkout flow.
 * Features:
 * - Step numbers with icons
 * - Visual progress bar between steps
 * - Step labels in Vietnamese
 * - Clickable completed steps for navigation
 * - Current step highlight
 * - Mobile responsive (compact mode)
 * - Dark mode support
 * - Accessible (WCAG 2.1 AA)
 */
export function CheckoutProgress({
  currentStep,
  totalSteps = 2,
  steps = CHECKOUT_STEPS,
  onStepClick,
  allowStepNavigation = true,
  className,
  showDescription = false,
  compact = false,
}: CheckoutProgressProps) {
  // Calculate progress percentage
  const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;

  // Handle step click
  const handleStepClick = React.useCallback(
    (stepNumber: number) => {
      if (allowStepNavigation && stepNumber < currentStep && onStepClick) {
        onStepClick(stepNumber);
      }
    },
    [allowStepNavigation, currentStep, onStepClick]
  );

  // Get step status
  const getStepStatus = (stepNumber: number): 'completed' | 'current' | 'upcoming' => {
    if (stepNumber < currentStep) return 'completed';
    if (stepNumber === currentStep) return 'current';
    return 'upcoming';
  };

  // Keyboard handler for accessibility
  const handleKeyDown = React.useCallback(
    (stepNumber: number) => (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleStepClick(stepNumber);
      }
    },
    [handleStepClick]
  );

  return (
    <nav
      aria-label="Checkout progress"
      className={cn('w-full', className)}
    >
      {/* Active step text for screen readers and mobile */}
      <p className="sr-only">
        {getActiveStepText(currentStep, totalSteps)}
      </p>

      {/* Mobile compact view - just shows current step */}
      {compact && (
        <div className="md:hidden flex items-center justify-center gap-2 py-2 px-4 bg-muted/50 rounded-lg">
          <span className="text-sm font-medium text-primary">
            {getActiveStepText(currentStep, totalSteps)}
          </span>
        </div>
      )}

      {/* Desktop progress indicator */}
      <div className={cn('relative', compact && 'hidden md:block')}>
        {/* Progress bar background */}
        <div
          className="absolute top-5 left-0 right-0 h-0.5 bg-muted"
          aria-hidden="true"
        >
          {/* Progress bar fill */}
          <div
            className="h-full bg-primary transition-all duration-500 ease-in-out"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>

        {/* Steps */}
        <ol className="relative flex justify-between">
          {steps.slice(0, totalSteps).map((step) => {
            const status = getStepStatus(step.number);
            const isClickable = allowStepNavigation && status === 'completed' && onStepClick;
            const StepIcon = step.icon;

            return (
              <li
                key={step.id}
                className="flex flex-col items-center"
              >
                {/* Step circle */}
                <button
                  type="button"
                  onClick={() => handleStepClick(step.number)}
                  onKeyDown={handleKeyDown(step.number)}
                  disabled={!isClickable}
                  aria-current={status === 'current' ? 'step' : undefined}
                  aria-label={`${step.label}${status === 'completed' ? ' - Da hoan thanh' : status === 'current' ? ' - Dang thuc hien' : ''}`}
                  className={cn(
                    'relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-200',
                    // Completed step styles
                    status === 'completed' && [
                      'bg-primary border-primary text-primary-foreground',
                      isClickable && 'cursor-pointer hover:bg-primary/90 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
                      !isClickable && 'cursor-default',
                    ],
                    // Current step styles
                    status === 'current' && [
                      'bg-background border-primary text-primary',
                      'ring-4 ring-primary/20',
                      'cursor-default',
                    ],
                    // Upcoming step styles
                    status === 'upcoming' && [
                      'bg-background border-muted text-muted-foreground',
                      'cursor-default',
                    ]
                  )}
                >
                  {status === 'completed' ? (
                    <Check className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <StepIcon className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>

                {/* Step label */}
                <div className="mt-2 text-center">
                  <span
                    className={cn(
                      'block text-sm font-medium transition-colors',
                      status === 'completed' && 'text-primary',
                      status === 'current' && 'text-foreground',
                      status === 'upcoming' && 'text-muted-foreground'
                    )}
                  >
                    {step.label}
                  </span>

                  {/* Step description (optional) */}
                  {showDescription && (
                    <span
                      className={cn(
                        'block text-xs mt-0.5 transition-colors',
                        status === 'current'
                          ? 'text-muted-foreground'
                          : 'text-muted-foreground/60'
                      )}
                    >
                      {step.description}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

/**
 * Simple step indicator text component
 * Shows "Buoc 1/3: Dia chi" style text
 */
export interface StepIndicatorTextProps {
  /** Current step number */
  currentStep: number;
  /** Total steps */
  totalSteps?: number;
  /** Additional CSS classes */
  className?: string;
}

export function StepIndicatorText({
  currentStep,
  totalSteps = 2,
  className,
}: StepIndicatorTextProps) {
  return (
    <p className={cn('text-sm text-muted-foreground', className)}>
      {getActiveStepText(currentStep, totalSteps)}
    </p>
  );
}

/**
 * Mini progress bar component
 * Just shows the progress bar without step details
 */
export interface MiniProgressBarProps {
  /** Current step number */
  currentStep: number;
  /** Total steps */
  totalSteps?: number;
  /** Additional CSS classes */
  className?: string;
}

export function MiniProgressBar({
  currentStep,
  totalSteps = 2,
  className,
}: MiniProgressBarProps) {
  const progressPercentage = (currentStep / totalSteps) * 100;

  return (
    <div
      className={cn('w-full', className)}
      role="progressbar"
      aria-valuenow={currentStep}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-label={getActiveStepText(currentStep, totalSteps)}
    >
      {/* Progress bar background */}
      <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
        {/* Progress bar fill */}
        <div
          className="h-full bg-primary transition-all duration-500 ease-in-out rounded-full"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {/* Step text */}
      <p className="mt-1 text-xs text-center text-muted-foreground">
        {getActiveStepText(currentStep, totalSteps)}
      </p>
    </div>
  );
}

/**
 * Compact horizontal step indicator for tight spaces
 */
export interface CompactStepIndicatorProps {
  /** Current step number */
  currentStep: number;
  /** Total steps */
  totalSteps?: number;
  /** Additional CSS classes */
  className?: string;
}

export function CompactStepIndicator({
  currentStep,
  totalSteps = 2,
  className,
}: CompactStepIndicatorProps) {
  return (
    <div
      className={cn('flex items-center gap-1', className)}
      role="progressbar"
      aria-valuenow={currentStep}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-label={getActiveStepText(currentStep, totalSteps)}
    >
      {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step) => (
        <div
          key={step}
          className={cn(
            'h-1.5 flex-1 rounded-full transition-colors duration-200',
            step <= currentStep ? 'bg-primary' : 'bg-muted'
          )}
        />
      ))}
    </div>
  );
}
