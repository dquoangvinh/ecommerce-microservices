'use client';

import { useEffect, useState, createContext, useContext, useCallback, useId } from 'react';

/**
 * Live Region Component
 *
 * Provides aria-live regions for announcing dynamic content updates
 * to screen reader users.
 *
 * WCAG 4.1.3: Status Messages (Level AA)
 * @see https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html
 */

type LiveRegionPoliteness = 'polite' | 'assertive' | 'off';

interface LiveRegionProps {
  /** The message to announce */
  message: string;
  /** How urgent the announcement is */
  politeness?: LiveRegionPoliteness;
  /** Whether to announce the entire region on updates */
  atomic?: boolean;
  /** Clear delay in ms (0 = don't clear) */
  clearDelay?: number;
  /** Additional CSS classes */
  className?: string;
}

export function LiveRegion({
  message,
  politeness = 'polite',
  atomic = true,
  clearDelay = 1000,
  className = '',
}: LiveRegionProps) {
  const [currentMessage, setCurrentMessage] = useState('');

  useEffect(() => {
    if (message) {
      setCurrentMessage(message);

      if (clearDelay > 0) {
        const timeoutId = setTimeout(() => {
          setCurrentMessage('');
        }, clearDelay);

        return () => clearTimeout(timeoutId);
      }
    }
  }, [message, clearDelay]);

  return (
    <div
      role="status"
      aria-live={politeness}
      aria-atomic={atomic}
      className={`sr-only ${className}`}
    >
      {currentMessage}
    </div>
  );
}

/**
 * Alert Region Component
 *
 * For critical alerts that must be announced immediately.
 * Uses role="alert" which implicitly has aria-live="assertive".
 */
interface AlertRegionProps {
  /** The alert message */
  message: string;
  /** Type of alert for styling purposes */
  type?: 'error' | 'warning' | 'success' | 'info';
  /** Whether to show visually or screen-reader only */
  visuallyHidden?: boolean;
}

export function AlertRegion({
  message,
  type = 'info',
  visuallyHidden = true,
}: AlertRegionProps) {
  if (!message) return null;

  const className = visuallyHidden
    ? 'sr-only'
    : `alert alert-${type} p-4 rounded-md`;

  return (
    <div role="alert" className={className}>
      {message}
    </div>
  );
}

/**
 * Live Region Context
 *
 * Provides a global way to announce messages from anywhere in the app.
 */
interface Announcement {
  id: string;
  message: string;
  politeness: LiveRegionPoliteness;
}

interface LiveRegionContextValue {
  announce: (message: string, politeness?: LiveRegionPoliteness) => void;
  announcePolite: (message: string) => void;
  announceAssertive: (message: string) => void;
}

const LiveRegionContext = createContext<LiveRegionContextValue | null>(null);

export function useLiveRegion() {
  const context = useContext(LiveRegionContext);
  if (!context) {
    throw new Error('useLiveRegion must be used within a LiveRegionProvider');
  }
  return context;
}

interface LiveRegionProviderProps {
  children: React.ReactNode;
}

export function LiveRegionProvider({ children }: LiveRegionProviderProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const baseId = useId();

  const announce = useCallback(
    (message: string, politeness: LiveRegionPoliteness = 'polite') => {
      const id = `${baseId}-${Date.now()}`;
      setAnnouncements((prev) => [...prev, { id, message, politeness }]);

      // Remove announcement after it's been read
      setTimeout(() => {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      }, 1000);
    },
    [baseId]
  );

  const announcePolite = useCallback(
    (message: string) => announce(message, 'polite'),
    [announce]
  );

  const announceAssertive = useCallback(
    (message: string) => announce(message, 'assertive'),
    [announce]
  );

  return (
    <LiveRegionContext.Provider value={{ announce, announcePolite, announceAssertive }}>
      {children}

      {/* Polite announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcements
          .filter((a) => a.politeness === 'polite')
          .map((a) => a.message)
          .join('. ')}
      </div>

      {/* Assertive announcements */}
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {announcements
          .filter((a) => a.politeness === 'assertive')
          .map((a) => a.message)
          .join('. ')}
      </div>
    </LiveRegionContext.Provider>
  );
}

/**
 * Announce on mount hook
 *
 * Useful for announcing when a component appears (e.g., toast, modal).
 */
export function useAnnounceOnMount(message: string, politeness: LiveRegionPoliteness = 'polite') {
  const { announce } = useLiveRegion();

  useEffect(() => {
    if (message) {
      announce(message, politeness);
    }
  }, [message, politeness, announce]);
}
