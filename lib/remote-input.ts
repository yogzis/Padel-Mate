import type { TeamId } from './domain';

/**
 * Thresholds derived from V4/V5 Android Chrome remote diagnostics:
 * - Directional swipes: 243–366 CSS px displacement
 * - Stationary Center tap: 8.1–17.7 ms contact duration
 * - Stationary Top Round tap: 46.2–65.7 ms contact duration
 * - 25–40 ms is intentionally left as an ambiguity gap that produces no action.
 */
export const REMOTE_SWIPE_MIN_PX = 85;
export const REMOTE_STATIONARY_MAX_PX = 25;
export const REMOTE_CENTER_MAX_MS = 25;
export const REMOTE_TOP_ROUND_MIN_MS = 40;
export const REMOTE_TOP_ROUND_MAX_MS = 120;

/** Grace window after a confirmation dialog opens before Center can confirm it. */
export const REMOTE_CONFIRM_GRACE_MS = 1200;

/** Window after a pen contact ends during which synthetic clicks are suppressed. */
export const REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS = 450;

export type RemoteGesture = 'swipe' | 'center' | 'top-round';

export type RemoteGestureSample = {
  dx: number;
  dy: number;
  durationMs: number;
};

export type RemoteCommand =
  | { kind: 'point'; team: TeamId }
  | { kind: 'undo'; team: TeamId }
  | { kind: 'confirm' }
  | { kind: 'cancel' };

export function classifyRemoteGesture(sample: RemoteGestureSample): RemoteGesture | null {
  const { dx, dy, durationMs } = sample;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(durationMs) || durationMs < 0) {
    return null;
  }

  if (Math.abs(dx) >= REMOTE_SWIPE_MIN_PX || Math.abs(dy) >= REMOTE_SWIPE_MIN_PX) {
    return 'swipe';
  }

  const distance = Math.hypot(dx, dy);
  if (distance >= REMOTE_STATIONARY_MAX_PX) {
    return null;
  }

  if (durationMs <= REMOTE_CENTER_MAX_MS) {
    return 'center';
  }

  if (durationMs >= REMOTE_TOP_ROUND_MIN_MS && durationMs <= REMOTE_TOP_ROUND_MAX_MS) {
    return 'top-round';
  }

  return null;
}

export function resolveRemoteCommand(options: {
  gesture: RemoteGesture | null;
  team: TeamId;
  hasPendingConfirmation: boolean;
  confirmReady: boolean;
}): RemoteCommand | null {
  const { gesture, team, hasPendingConfirmation, confirmReady } = options;
  if (!gesture) return null;

  if (hasPendingConfirmation) {
    if (gesture === 'center') {
      return confirmReady ? { kind: 'confirm' } : null;
    }
    if (gesture === 'top-round') {
      return { kind: 'cancel' };
    }
    return null;
  }

  if (gesture === 'top-round') {
    return { kind: 'undo', team };
  }

  return { kind: 'point', team };
}
