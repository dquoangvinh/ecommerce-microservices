'use client';

import * as React from 'react';

/**
 * Keyboard Navigation Utilities
 *
 * Provides keyboard navigation support for custom components.
 *
 * WCAG 2.1.1: Keyboard (Level A)
 * WCAG 2.1.2: No Keyboard Trap (Level A)
 * WCAG 2.4.7: Focus Visible (Level AA)
 *
 * @see https://www.w3.org/WAI/WCAG21/Understanding/keyboard.html
 */

// Common key codes
export const Keys = {
  Enter: 'Enter',
  Space: ' ',
  Escape: 'Escape',
  Tab: 'Tab',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
} as const;

/**
 * Hook for handling keyboard events on interactive elements
 */
export function useKeyboardInteraction(
  onActivate?: () => void,
  options?: {
    /** Keys that trigger activation (default: Enter, Space) */
    activationKeys?: string[];
    /** Keys that trigger cancel (default: Escape) */
    cancelKeys?: string[];
    /** Callback for cancel action */
    onCancel?: () => void;
  }
) {
  const {
    activationKeys = [Keys.Enter, Keys.Space],
    cancelKeys = [Keys.Escape],
    onCancel,
  } = options || {};

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent) => {
      if (activationKeys.includes(event.key)) {
        event.preventDefault();
        onActivate?.();
      } else if (cancelKeys.includes(event.key)) {
        event.preventDefault();
        onCancel?.();
      }
    },
    [activationKeys, cancelKeys, onActivate, onCancel]
  );

  return { onKeyDown: handleKeyDown };
}

/**
 * Hook for roving tabindex pattern (e.g., for toolbars, menu bars)
 *
 * @see https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_roving_tabindex
 */
export function useRovingTabIndex<T extends HTMLElement>(
  itemCount: number,
  options?: {
    /** Initial focused index */
    initialIndex?: number;
    /** Whether to wrap at ends */
    wrap?: boolean;
    /** Orientation */
    orientation?: 'horizontal' | 'vertical' | 'both';
    /** Callback when index changes */
    onIndexChange?: (index: number) => void;
  }
) {
  const {
    initialIndex = 0,
    wrap = true,
    orientation = 'horizontal',
    onIndexChange,
  } = options || {};

  const [focusedIndex, setFocusedIndex] = React.useState(initialIndex);
  const itemRefs = React.useRef<(T | null)[]>([]);

  const setItemRef = React.useCallback((index: number) => (el: T | null) => {
    itemRefs.current[index] = el;
  }, []);

  const moveFocus = React.useCallback(
    (newIndex: number) => {
      let targetIndex = newIndex;

      if (wrap) {
        if (targetIndex < 0) targetIndex = itemCount - 1;
        if (targetIndex >= itemCount) targetIndex = 0;
      } else {
        targetIndex = Math.max(0, Math.min(itemCount - 1, targetIndex));
      }

      setFocusedIndex(targetIndex);
      itemRefs.current[targetIndex]?.focus();
      onIndexChange?.(targetIndex);
    },
    [itemCount, wrap, onIndexChange]
  );

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent) => {
      const isHorizontal = orientation === 'horizontal' || orientation === 'both';
      const isVertical = orientation === 'vertical' || orientation === 'both';

      switch (event.key) {
        case Keys.ArrowLeft:
          if (isHorizontal) {
            event.preventDefault();
            moveFocus(focusedIndex - 1);
          }
          break;
        case Keys.ArrowRight:
          if (isHorizontal) {
            event.preventDefault();
            moveFocus(focusedIndex + 1);
          }
          break;
        case Keys.ArrowUp:
          if (isVertical) {
            event.preventDefault();
            moveFocus(focusedIndex - 1);
          }
          break;
        case Keys.ArrowDown:
          if (isVertical) {
            event.preventDefault();
            moveFocus(focusedIndex + 1);
          }
          break;
        case Keys.Home:
          event.preventDefault();
          moveFocus(0);
          break;
        case Keys.End:
          event.preventDefault();
          moveFocus(itemCount - 1);
          break;
      }
    },
    [focusedIndex, itemCount, moveFocus, orientation]
  );

  const getItemProps = React.useCallback(
    (index: number) => ({
      ref: setItemRef(index),
      tabIndex: index === focusedIndex ? 0 : -1,
      onKeyDown: handleKeyDown,
      'data-focused': index === focusedIndex,
    }),
    [focusedIndex, handleKeyDown, setItemRef]
  );

  return {
    focusedIndex,
    setFocusedIndex,
    getItemProps,
    moveFocus,
  };
}

/**
 * Hook for arrow key navigation within a container
 */
export function useArrowKeyNavigation<T extends HTMLElement>(
  containerRef: React.RefObject<T>,
  options?: {
    /** Selector for focusable items */
    itemSelector?: string;
    /** Orientation */
    orientation?: 'horizontal' | 'vertical' | 'both';
    /** Whether to wrap at ends */
    wrap?: boolean;
  }
) {
  const {
    itemSelector = 'button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])',
    orientation = 'vertical',
    wrap = true,
  } = options || {};

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const items = Array.from(
        container.querySelectorAll<HTMLElement>(itemSelector)
      ).filter((el) => !el.hasAttribute('disabled'));

      if (items.length === 0) return;

      const currentIndex = items.findIndex(
        (el) => el === document.activeElement
      );
      if (currentIndex === -1) return;

      const isHorizontal = orientation === 'horizontal' || orientation === 'both';
      const isVertical = orientation === 'vertical' || orientation === 'both';

      let newIndex = currentIndex;

      switch (event.key) {
        case Keys.ArrowUp:
          if (isVertical) {
            event.preventDefault();
            newIndex = currentIndex - 1;
          }
          break;
        case Keys.ArrowDown:
          if (isVertical) {
            event.preventDefault();
            newIndex = currentIndex + 1;
          }
          break;
        case Keys.ArrowLeft:
          if (isHorizontal) {
            event.preventDefault();
            newIndex = currentIndex - 1;
          }
          break;
        case Keys.ArrowRight:
          if (isHorizontal) {
            event.preventDefault();
            newIndex = currentIndex + 1;
          }
          break;
        case Keys.Home:
          event.preventDefault();
          newIndex = 0;
          break;
        case Keys.End:
          event.preventDefault();
          newIndex = items.length - 1;
          break;
        default:
          return;
      }

      if (wrap) {
        if (newIndex < 0) newIndex = items.length - 1;
        if (newIndex >= items.length) newIndex = 0;
      } else {
        newIndex = Math.max(0, Math.min(items.length - 1, newIndex));
      }

      items[newIndex]?.focus();
    };

    container.addEventListener('keydown', handleKeyDown);
    return () => container.removeEventListener('keydown', handleKeyDown);
  }, [containerRef, itemSelector, orientation, wrap]);
}

/**
 * Make a clickable element also keyboard accessible
 */
interface KeyboardClickableProps {
  children: React.ReactNode;
  onClick: () => void;
  /** Element to render as */
  as?: React.ElementType;
  /** Additional class names */
  className?: string;
  /** Accessible label */
  'aria-label'?: string;
  /** Whether the element is disabled */
  disabled?: boolean;
}

export function KeyboardClickable({
  children,
  onClick,
  as: Component = 'div',
  className = '',
  'aria-label': ariaLabel,
  disabled = false,
}: KeyboardClickableProps) {
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return;

    if (event.key === Keys.Enter || event.key === Keys.Space) {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <Component
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={disabled ? undefined : onClick}
      onKeyDown={handleKeyDown}
      aria-label={ariaLabel}
      aria-disabled={disabled}
      className={className}
    >
      {children}
    </Component>
  );
}

/**
 * Keyboard Shortcuts Provider
 *
 * Registers global keyboard shortcuts.
 */
interface KeyboardShortcut {
  /** Keyboard key */
  key: string;
  /** Modifier keys */
  modifiers?: {
    ctrl?: boolean;
    alt?: boolean;
    shift?: boolean;
    meta?: boolean;
  };
  /** Action to perform */
  action: () => void;
  /** Description for help dialog */
  description?: string;
  /** Whether the shortcut is enabled */
  enabled?: boolean;
}

interface KeyboardShortcutsContextValue {
  shortcuts: KeyboardShortcut[];
  registerShortcut: (shortcut: KeyboardShortcut) => void;
  unregisterShortcut: (key: string) => void;
}

const KeyboardShortcutsContext = React.createContext<KeyboardShortcutsContextValue | null>(null);

export function useKeyboardShortcuts() {
  const context = React.useContext(KeyboardShortcutsContext);
  if (!context) {
    throw new Error('useKeyboardShortcuts must be used within a KeyboardShortcutsProvider');
  }
  return context;
}

interface KeyboardShortcutsProviderProps {
  children: React.ReactNode;
  /** Initial shortcuts */
  shortcuts?: KeyboardShortcut[];
}

export function KeyboardShortcutsProvider({
  children,
  shortcuts: initialShortcuts = [],
}: KeyboardShortcutsProviderProps) {
  const [shortcuts, setShortcuts] = React.useState<KeyboardShortcut[]>(initialShortcuts);

  const registerShortcut = React.useCallback((shortcut: KeyboardShortcut) => {
    setShortcuts((prev) => [...prev.filter((s) => s.key !== shortcut.key), shortcut]);
  }, []);

  const unregisterShortcut = React.useCallback((key: string) => {
    setShortcuts((prev) => prev.filter((s) => s.key !== key));
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      for (const shortcut of shortcuts) {
        if (shortcut.enabled === false) continue;

        const { modifiers = {} } = shortcut;
        const matchesKey = event.key.toLowerCase() === shortcut.key.toLowerCase();
        const matchesCtrl = !!modifiers.ctrl === event.ctrlKey;
        const matchesAlt = !!modifiers.alt === event.altKey;
        const matchesShift = !!modifiers.shift === event.shiftKey;
        const matchesMeta = !!modifiers.meta === event.metaKey;

        if (matchesKey && matchesCtrl && matchesAlt && matchesShift && matchesMeta) {
          event.preventDefault();
          shortcut.action();
          return;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);

  return (
    <KeyboardShortcutsContext.Provider
      value={{ shortcuts, registerShortcut, unregisterShortcut }}
    >
      {children}
    </KeyboardShortcutsContext.Provider>
  );
}

/**
 * Hook to register a keyboard shortcut
 */
export function useRegisterShortcut(
  shortcut: KeyboardShortcut,
  deps: React.DependencyList = []
) {
  const { registerShortcut, unregisterShortcut } = useKeyboardShortcuts();

  React.useEffect(() => {
    registerShortcut(shortcut);
    return () => unregisterShortcut(shortcut.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shortcut.key, ...deps]);
}

/**
 * Common shortcuts for e-commerce
 */
export const CommonShortcuts = {
  search: { key: '/', description: 'Tìm kiếm' },
  home: { key: 'h', modifiers: { alt: true }, description: 'Về trang chủ' },
  cart: { key: 'c', modifiers: { alt: true }, description: 'Mở giỏ hàng' },
  help: { key: '?', description: 'Mở trợ giúp' },
};
