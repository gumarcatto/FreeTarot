import { useSyncExternalStore } from 'react';

export interface OnlineStatusTarget {
  addEventListener: (type: 'online' | 'offline', listener: () => void) => void;
  removeEventListener: (type: 'online' | 'offline', listener: () => void) => void;
}

/**
 * Safely reads connectivity status, defaulting to `true` when `navigator` is absent.
 */
export function readOnlineStatus(nav?: Pick<Navigator, 'onLine'>): boolean {
  const source = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  if (!source || typeof source.onLine !== 'boolean') {
    return true;
  }
  return source.onLine;
}

/**
 * Subscribes to `online` and `offline` events and returns an unsubscribe cleanup function.
 */
export function subscribeOnlineStatus(
  win: OnlineStatusTarget | undefined,
  onStoreChange: () => void,
): () => void {
  if (!win) {
    return () => {};
  }
  win.addEventListener('online', onStoreChange);
  win.addEventListener('offline', onStoreChange);
  return () => {
    win.removeEventListener('online', onStoreChange);
    win.removeEventListener('offline', onStoreChange);
  };
}

function getSnapshot(): boolean {
  return readOnlineStatus();
}

function getServerSnapshot(): boolean {
  return true;
}

function subscribe(onStoreChange: () => void): () => void {
  return subscribeOnlineStatus(typeof window !== 'undefined' ? window : undefined, onStoreChange);
}

/**
 * Reactive online/offline hook backed by React 19 `useSyncExternalStore`.
 */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
