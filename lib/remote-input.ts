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

/** Grace window after a confirmation dialog opens before an arrow can confirm it. */
export const REMOTE_CONFIRM_GRACE_MS = 1200;

/** Window after a pen contact ends during which synthetic clicks are suppressed. */
export const REMOTE_SYNTHETIC_CLICK_SUPPRESS_MS = 450;

/** Suppress only remote pen clicks; never swallow a real finger or mouse click. */
export function shouldSuppressRemoteClick(
  pointerType: string | undefined,
  withinSuppressionWindow: boolean,
  nearPenRelease: boolean,
): boolean {
  if (!withinSuppressionWindow) return false;
  // Chrome on Asus exposes synthetic remote clicks as PointerEvents with pointerType pen.
  if (pointerType === 'pen') return true;
  // Legacy browsers may emit MouseEvent clicks without a pointerType.
  return !pointerType && nearPenRelease;
}


export type RemoteGesture = 'swipe' | 'center' | 'top-round';

export type RemoteGestureThresholds = {
  swipeMinPx: number;
  stationaryMaxPx: number;
  centerMaxMs: number;
  topRoundMinMs: number;
  topRoundMaxMs: number;
};

export const DEFAULT_REMOTE_THRESHOLDS: RemoteGestureThresholds = {
  swipeMinPx: REMOTE_SWIPE_MIN_PX,
  stationaryMaxPx: REMOTE_STATIONARY_MAX_PX,
  centerMaxMs: REMOTE_CENTER_MAX_MS,
  topRoundMinMs: REMOTE_TOP_ROUND_MIN_MS,
  topRoundMaxMs: REMOTE_TOP_ROUND_MAX_MS,
};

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

export function classifyRemoteGesture(
  sample: RemoteGestureSample,
  thresholds: RemoteGestureThresholds = DEFAULT_REMOTE_THRESHOLDS,
): RemoteGesture | null {
  const { dx, dy, durationMs } = sample;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(durationMs) || durationMs < 0) {
    return null;
  }

  if (Math.abs(dx) >= thresholds.swipeMinPx || Math.abs(dy) >= thresholds.swipeMinPx) {
    return 'swipe';
  }

  const distance = Math.hypot(dx, dy);
  if (distance >= thresholds.stationaryMaxPx) {
    return null;
  }

  if (durationMs <= thresholds.centerMaxMs) {
    return 'center';
  }

  if (durationMs >= thresholds.topRoundMinMs && durationMs <= thresholds.topRoundMaxMs) {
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

  // Top Round is unsafe on the target Android phone even outside the app.
  // Never turn its synthetic pen tap into a command.
  if (gesture === 'top-round') return null;

  if (hasPendingConfirmation) {
    // Center means back/cancel, even during the confirmation grace window.
    if (gesture === 'center') return { kind: 'cancel' };
    // Directional buttons can confirm only after the existing safety delay.
    return confirmReady ? { kind: 'confirm' } : null;
  }

  if (gesture === 'center') return { kind: 'undo', team };
  return { kind: 'point', team };
}
