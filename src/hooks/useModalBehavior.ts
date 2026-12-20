import { useEffect, useRef } from 'react';

let activeModalCount = 0;
let previousBodyOverflow = '';

/**
 * Shared modal behavior:
 * - Closes on Escape using a stable ref to the latest onClose callback.
 * - Locks document.body.style.overflow with a module-level ref count so stacked
 *   modals only restore the previous overflow value when the last modal closes.
 * - Captures document.activeElement on mount and restores focus on unmount.
 */
export function useModalBehavior(onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (activeModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalCount += 1;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);

      activeModalCount = Math.max(0, activeModalCount - 1);
      if (activeModalCount === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }

      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        try {
          previouslyFocused.focus();
        } catch {
          // Ignore focus restoration errors (e.g., element removed from DOM)
        }
      }
    };
  }, []);
}
