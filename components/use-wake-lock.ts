'use client';

import { useEffect } from 'react';

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

/**
 * Keeps the phone screen awake while the live scoreboard is open on both
 * Android Chrome and iOS Safari 16.4+, re-acquiring after tab switches.
 */
export function useScreenWakeLock(isActive: boolean): void {
  useEffect(() => {
    if (!isActive || typeof navigator === 'undefined') return;
    const wakeLockApi = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLockApi) return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;
      try {
        const nextSentinel = await wakeLockApi.request('screen');
        if (cancelled) {
          void nextSentinel.release().catch(() => undefined);
          return;
        }
        sentinel = nextSentinel;
      } catch {
        // Ignore when blocked by Low Power Mode or unsupported browser policy.
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => undefined);
      }
      sentinel = null;
    };
  }, [isActive]);
}
