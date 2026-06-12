import { useEffect } from 'react';

/**
 * Warns the user before leaving the page when there are unsaved changes.
 * Uses the browser's native `beforeunload` event for tab close / reload.
 *
 * Note: Next.js App Router does not expose a navigation blocker API,
 * so client-side route changes (Link clicks) are NOT intercepted.
 * This is consistent with the Next.js team's recommendation.
 *
 * @param isDirty - Whether the form has unsaved changes
 */
export function useUnsavedChanges(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);
}
