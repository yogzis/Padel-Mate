import type { RemoteGestureSample, RemoteGestureThresholds } from './remote-input';

export const REMOTE_MODEL_ID = 'pen-pointer-remote-v1';
export const REMOTE_MODEL_NAME = 'Bluetooth pointer remote';
export const CALIBRATION_SAMPLES_PER_ACTION = 3;
export type CalibrationAction = 'swipe' | 'center' | 'top-round';
export type CalibrationSamples = Record<CalibrationAction, RemoteGestureSample[]>;

export const EMPTY_CALIBRATION_SAMPLES = (): CalibrationSamples => ({
  swipe: [], center: [], 'top-round': [],
});

/**
 * A calibration is intentionally limited to trusted pen-pointer events.
 * Mouse/touch clicks are not distinguishable from normal user interaction in
 * the browser, so never activate a profile learned from them.
 */
export function deriveRemoteThresholds(samples: CalibrationSamples): RemoteGestureThresholds | null {
  const groups = [samples.swipe, samples.center, samples['top-round']];
  if (groups.some((group) => group.length < CALIBRATION_SAMPLES_PER_ACTION
    || group.some((sample) => !validSample(sample)))) return null;

  const distances = (group: RemoteGestureSample[]) => group.map(({ dx, dy }) => Math.hypot(dx, dy));
  const swipeDistances = distances(samples.swipe);
  const stationaryDistances = distances([...samples.center, ...samples['top-round']]);
  const minSwipe = Math.min(...swipeDistances);
  const maxStationary = Math.max(...stationaryDistances);
  const maxCenter = Math.max(...samples.center.map((sample) => sample.durationMs));
  const minTop = Math.min(...samples['top-round'].map((sample) => sample.durationMs));
  const maxTop = Math.max(...samples['top-round'].map((sample) => sample.durationMs));

  if (minSwipe < 60 || maxStationary >= 30 || minTop - maxCenter < 14 || maxTop > 1000) return null;
  const swipeMinPx = Math.max(40, Math.floor(minSwipe * 0.55));
  const stationaryMaxPx = Math.min(35, Math.max(12, Math.ceil(maxStationary + 8)));
  if (swipeMinPx <= stationaryMaxPx + 15) return null;

  const margin = Math.min(8, Math.floor((minTop - maxCenter) / 4));
  const thresholds: RemoteGestureThresholds = {
    swipeMinPx,
    stationaryMaxPx,
    centerMaxMs: Math.ceil(maxCenter + margin),
    topRoundMinMs: Math.floor(minTop - margin),
    topRoundMaxMs: Math.ceil(Math.max(maxTop * 1.35, minTop + 12)),
  };
  return isSafeRemoteThresholds(thresholds) ? thresholds : null;
}

export function isSafeRemoteThresholds(value: unknown): value is RemoteGestureThresholds {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<RemoteGestureThresholds>;
  const valid = (n: unknown, min: number, max: number): n is number => (
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
  );
  return valid(v.swipeMinPx, 40, 1000)
    && valid(v.stationaryMaxPx, 5, 35)
    && valid(v.centerMaxMs, 5, 500)
    && valid(v.topRoundMinMs, 10, 800)
    && valid(v.topRoundMaxMs, 20, 1500)
    && v.swipeMinPx > v.stationaryMaxPx + 15
    && v.centerMaxMs + 4 < v.topRoundMinMs
    && v.topRoundMinMs < v.topRoundMaxMs;
}

function validSample(sample: RemoteGestureSample): boolean {
  return [sample.dx, sample.dy, sample.durationMs].every((value) => Number.isFinite(value))
    && sample.durationMs >= 0 && sample.durationMs <= 1500
    && Math.abs(sample.dx) <= 4000 && Math.abs(sample.dy) <= 4000;
}
