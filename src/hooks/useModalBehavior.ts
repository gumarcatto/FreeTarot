import { useEffect, useRef } from 'react';

interface ModalStackEntry {
  id: symbol;
  close: () => void;
}

const modalStack: ModalStackEntry[] = [];
let activeModalCount = 0;
let previousBodyOverflow = '';

function handleGlobalKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && modalStack.length > 0) {
    event.stopPropagation();
    const topModal = modalStack[modalStack.length - 1];
    topModal?.close();
  }
}

/**
 * Shared LIFO modal behavior:
 * - Maintains a single global Escape keydown listener while at least one modal is open,
 *   closing only the topmost modal on the stack.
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

    const modalId = Symbol('modal');
    modalStack.push({
      id: modalId,
      close: () => onCloseRef.current(),
    });

    if (activeModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleGlobalKeyDown);
    }
    activeModalCount += 1;

    return () => {
      const idx = modalStack.findIndex((entry) => entry.id === modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      activeModalCount = Math.max(0, activeModalCount - 1);
      if (activeModalCount === 0) {
        window.removeEventListener('keydown', handleGlobalKeyDown);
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
