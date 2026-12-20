import { describe, expect, it, vi } from 'vitest';
import {
  readOnlineStatus,
  subscribeOnlineStatus,
  type OnlineStatusTarget,
} from './useOnlineStatus';

function createFakeWindow(): OnlineStatusTarget & {
  dispatch: (type: 'online' | 'offline') => void;
  listenerCount: (type: 'online' | 'offline') => number;
} {
  const map: Record<'online' | 'offline', Set<() => void>> = {
    online: new Set(),
    offline: new Set(),
  };

  return {
    addEventListener(type, listener) {
      map[type].add(listener);
    },
    removeEventListener(type, listener) {
      map[type].delete(listener);
    },
    dispatch(type) {
      for (const fn of map[type]) fn();
    },
    listenerCount(type) {
      return map[type].size;
    },
  };
}

describe('useOnlineStatus helpers', () => {
  it('readOnlineStatus retorna onLine quando informado e faz fallback para true', () => {
    expect(readOnlineStatus({ onLine: false })).toBe(false);
    expect(readOnlineStatus({ onLine: true })).toBe(true);
    expect(readOnlineStatus({} as Pick<Navigator, 'onLine'>)).toBe(true);
  });

  it('subscribeOnlineStatus escuta online/offline e remove ambos os listeners no cleanup', () => {
    const fakeWin = createFakeWindow();
    const onChange = vi.fn();

    const unsubscribe = subscribeOnlineStatus(fakeWin, onChange);
    expect(fakeWin.listenerCount('online')).toBe(1);
    expect(fakeWin.listenerCount('offline')).toBe(1);

    fakeWin.dispatch('offline');
    fakeWin.dispatch('online');
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(fakeWin.listenerCount('online')).toBe(0);
    expect(fakeWin.listenerCount('offline')).toBe(0);

    fakeWin.dispatch('offline');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('subscribeOnlineStatus tolera window indefinido retornando cleanup seguro', () => {
    const unsubscribe = subscribeOnlineStatus(undefined, vi.fn());
    expect(() => unsubscribe()).not.toThrow();
  });
});
