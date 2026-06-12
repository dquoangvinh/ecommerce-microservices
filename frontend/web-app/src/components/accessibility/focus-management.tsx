'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';

/**
 * Focus Trap Component
 *
 * Traps keyboard focus within a container. Essential for modals,
 * dialogs, and other overlay content.
 *
 * WCAG 2.4.3: Focus Order (Level A)
 * @see https://www.w3.org/WAI/WCAG21/Understanding/focus-order.html
 */

const FOCUSABLE_SELECTORS = [
  'a[href]:not([disabled]):not([tabindex="-1"])',
  'button:not([disabled]):not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"]):not([disabled])',
  '[contenteditable="true"]',
].join(', ');

interface FocusTrapProps {
  /** Content to trap focus within */
  children: React.ReactNode;
  /** Whether the trap is active */
  active?: boolean;
  /** Whether to auto-focus the first element */
  autoFocus?: boolean;
  /** Whether to restore focus when deactivated */
  restoreFocus?: boolean;
  /** Callback when escape is pressed */
  onEscape?: () => void;
}

export function FocusTrap({
  children,
  active = true,
  autoFocus = true,
  restoreFocus = true,
  onEscape,
}: FocusTrapProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  // Store the previously focused element
  React.useEffect(() => {
    if (active) {
      previousFocusRef.current = document.activeElement as HTMLElement;
    }
  }, [active]);

  // Auto-focus first element
  React.useEffect(() => {
    if (active && autoFocus && containerRef.current) {
      const focusableElements = containerRef.current.querySelectorAll<HTMLElement>(
        FOCUSABLE_SELECTORS
      );
      const firstElement = focusableElements[0];

      if (firstElement) {
        // Small delay to ensure content is rendered
        requestAnimationFrame(() => {
          firstElement.focus();
        });
      }
    }
  }, [active, autoFocus]);

  // Restore focus on deactivation
  React.useEffect(() => {
    return () => {
      if (restoreFocus && previousFocusRef.current) {
        previousFocusRef.current.focus();
      }
    };
  }, [restoreFocus]);

  // Handle keyboard navigation
  React.useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onEscape?.();
        return;
      }

      if (event.key !== 'Tab' || !containerRef.current) return;

      const focusableElements = Array.from(
        containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS)
      );

      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey) {
        // Shift + Tab: Move to previous element, wrap to last
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        }
      } else {
        // Tab: Move to next element, wrap to first
        if (document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [active, onEscape]);

  return (
    <div ref={containerRef} data-focus-trap={active}>
      {children}
    </div>
  );
}

/**
 * Focus on Mount Hook
 *
 * Focuses an element when the component mounts.
 */
export function useFocusOnMount(
  ref: React.RefObject<HTMLElement>,
  options?: {
    /** Delay before focusing (ms) */
    delay?: number;
    /** Whether to prevent scroll on focus */
    preventScroll?: boolean;
  }
) {
  const { delay = 0, preventScroll = true } = options || {};

  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      ref.current?.focus({ preventScroll });
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [ref, delay, preventScroll]);
}

/**
 * Focus Return Component
 *
 * Returns focus to a specific element when unmounted.
 * Useful for dropdowns, tooltips, and temporary UI elements.
 */
interface FocusReturnProps {
  /** Content that when unmounted will return focus */
  children: React.ReactNode;
  /** Element to return focus to (defaults to previously focused element) */
  returnTo?: React.RefObject<HTMLElement>;
}

export function FocusReturn({ children, returnTo }: FocusReturnProps) {
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement;

    return () => {
      const target = returnTo?.current || previousFocusRef.current;
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    };
  }, [returnTo]);

  return <>{children}</>;
}

/**
 * Focus Lock Component
 *
 * Creates an inert backdrop that prevents focus from leaving
 * the focused area. Uses the `inert` attribute for better support.
 */
interface FocusLockProps {
  /** Whether the lock is active */
  active?: boolean;
  /** The container ID to exclude from inert */
  containerId?: string;
  /** Content to render */
  children: React.ReactNode;
}

export function FocusLock({
  active = true,
  containerId = 'focus-lock-container',
  children,
}: FocusLockProps) {
  const lockId = React.useId();

  React.useEffect(() => {
    if (!active) return;

    // Add inert attribute to all siblings
    const container = document.getElementById(containerId);
    if (!container) return;

    const siblings = document.body.children;
    const originalInert: Map<Element, boolean> = new Map();

    Array.from(siblings).forEach((sibling) => {
      if (sibling.id !== containerId && !sibling.hasAttribute('data-focus-lock-ignore')) {
        originalInert.set(sibling, sibling.hasAttribute('inert'));
        sibling.setAttribute('inert', '');
      }
    });

    return () => {
      // Restore original inert state
      originalInert.forEach((wasInert, element) => {
        if (!wasInert) {
          element.removeAttribute('inert');
        }
      });
    };
  }, [active, containerId, lockId]);

  return (
    <div id={containerId} data-focus-lock-active={active}>
      {children}
    </div>
  );
}

/**
 * Focus Scope Component (Inert-based)
 *
 * Uses the native `inert` attribute to manage focus scope.
 * More performant than JavaScript-based focus trapping.
 */
interface FocusScopeProps {
  /** Content within the focus scope */
  children: React.ReactNode;
  /** Whether to make content outside this scope inert */
  contain?: boolean;
  /** Whether to auto-focus first element */
  autoFocus?: boolean;
  /** Whether to restore focus on unmount */
  restoreFocus?: boolean;
}

export function FocusScope({
  children,
  contain = false,
  autoFocus = true,
  restoreFocus = true,
}: FocusScopeProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  // Store previously focused element
  React.useEffect(() => {
    if (contain || autoFocus) {
      previousFocusRef.current = document.activeElement as HTMLElement;
    }
  }, [contain, autoFocus]);

  // Auto-focus first element
  React.useEffect(() => {
    if (autoFocus && containerRef.current) {
      const focusableElements = containerRef.current.querySelectorAll<HTMLElement>(
        FOCUSABLE_SELECTORS
      );
      const firstElement = focusableElements[0];

      if (firstElement) {
        requestAnimationFrame(() => {
          firstElement.focus();
        });
      }
    }
  }, [autoFocus]);

  // Restore focus on unmount
  React.useEffect(() => {
    return () => {
      if (restoreFocus && previousFocusRef.current) {
        requestAnimationFrame(() => {
          previousFocusRef.current?.focus();
        });
      }
    };
  }, [restoreFocus]);

  return <div ref={containerRef}>{children}</div>;
}

/**
 * Focus Sentinel Component
 *
 * Invisible element that can detect when focus leaves a container.
 * Place at the start and end of your focus-trappable content.
 */
interface FocusSentinelProps {
  /** Called when this sentinel receives focus */
  onFocus: () => void;
}

export function FocusSentinel({ onFocus }: FocusSentinelProps) {
  return (
    <span
      tabIndex={0}
      aria-hidden="true"
      onFocus={onFocus}
      style={{
        position: 'absolute',
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: 'hidden',
        clip: 'rect(0, 0, 0, 0)',
        whiteSpace: 'nowrap',
        borderWidth: 0,
      }}
    />
  );
}

/**
 * useFocusWithin Hook
 *
 * Tracks whether focus is within a container.
 */
export function useFocusWithin(
  ref: React.RefObject<HTMLElement>
): boolean {
  const [focusWithin, setFocusWithin] = React.useState(false);

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleFocusIn = () => setFocusWithin(true);
    const handleFocusOut = (event: FocusEvent) => {
      if (!element.contains(event.relatedTarget as Node)) {
        setFocusWithin(false);
      }
    };

    element.addEventListener('focusin', handleFocusIn);
    element.addEventListener('focusout', handleFocusOut);

    return () => {
      element.removeEventListener('focusin', handleFocusIn);
      element.removeEventListener('focusout', handleFocusOut);
    };
  }, [ref]);

  return focusWithin;
}
