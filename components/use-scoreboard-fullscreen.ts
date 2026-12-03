'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Browser fullscreen is best-effort: automatic entry needs a user gesture. */
export function useScoreboardFullscreen(isLive: boolean, activityId: string | null) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const attemptedForActivityRef = useRef<string | null>(null);

  const enterFullscreen = useCallback(async (): Promise<boolean> => {
    if (typeof document === 'undefined') return false;
    if (document.fullscreenElement) return true;
    if (typeof document.documentElement.requestFullscreen !== 'function') return false;
    try {
      await document.documentElement.requestFullscreen();
      return true;
    } catch {
      // No transient user activation, browser policy, or unsupported iOS browser.
      return false;
    }
  }, []);

  const exitFullscreen = useCallback(async (): Promise<void> => {
    if (typeof document === 'undefined' || !document.fullscreenElement) return;
    try {
      await document.exitFullscreen();
    } catch {
      // The browser may have already exited independently.
    }
  }, []);

  useEffect(() => {
    const update = () => setIsFullscreen(Boolean(document.fullscreenElement));
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => {
    if (!isLive) {
      attemptedForActivityRef.current = null;
      // Fullscreen was requested on Start Set before the scoreboard appeared.
      // Leave it when the user navigates away from the live scoreboard.
      if (document.fullscreenElement === document.documentElement) void exitFullscreen();
      return;
    }
    if (!activityId || attemptedForActivityRef.current === activityId) return;
    attemptedForActivityRef.current = activityId;
    // Works if the entering transition still has user activation; otherwise
    // the persistent manual control remains available.
    void enterFullscreen();
  }, [isLive, activityId, enterFullscreen, exitFullscreen]);

  return { isFullscreen, enterFullscreen, exitFullscreen };
}
