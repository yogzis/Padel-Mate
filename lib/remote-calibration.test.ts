import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALIBRATION_SAMPLES_PER_ACTION, EMPTY_CALIBRATION_SAMPLES,
  deriveRemoteThresholds, isSafeRemoteThresholds,
} from './remote-calibration';
import { classifyRemoteGesture, DEFAULT_REMOTE_THRESHOLDS } from './remote-input';

test('calibration records exactly three samples per button category', () => {
  assert.equal(CALIBRATION_SAMPLES_PER_ACTION, 3);
  assert.deepEqual(EMPTY_CALIBRATION_SAMPLES(), { swipe: [], center: [], 'top-round': [] });
});

const validSamples = () => ({
  swipe: [
    { dx: 244, dy: 0, durationMs: 152 },
    { dx: -300, dy: 0, durationMs: 200 },
    { dx: 0, dy: 270, durationMs: 180 },
  ],
  center: [
    { dx: 1, dy: 0, durationMs: 10 },
    { dx: 2, dy: 0, durationMs: 15 },
    { dx: 1, dy: 1, durationMs: 17 },
  ],
  'top-round': [
    { dx: 0, dy: 0, durationMs: 49 },
    { dx: 1, dy: 0, durationMs: 58 },
    { dx: 2, dy: 1, durationMs: 62 },
  ],
});

test('valid measured pen gestures produce a bounded, distinct profile', () => {
  const thresholds = deriveRemoteThresholds(validSamples());
  assert.ok(thresholds);
  assert.ok(isSafeRemoteThresholds(thresholds));
  assert.equal(classifyRemoteGesture({ dx: -244, dy: 0, durationMs: 200 }, thresholds), 'swipe');
  assert.equal(classifyRemoteGesture({ dx: 1, dy: 1, durationMs: 15 }, thresholds), 'center');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 60 }, thresholds), 'top-round');
  assert.equal(classifyRemoteGesture({
    dx: 0, dy: 0, durationMs: (thresholds.centerMaxMs + thresholds.topRoundMinMs) / 2,
  }, thresholds), null);
});

test('incomplete and overlapping samples cannot produce an active profile', () => {
  const incomplete = validSamples();
  incomplete.center.pop();
  assert.equal(deriveRemoteThresholds(incomplete), null);
  const overlapping = validSamples();
  overlapping['top-round'] = overlapping['top-round'].map((sample) => ({ ...sample, durationMs: 22 }));
  assert.equal(deriveRemoteThresholds(overlapping), null);
});

test('invalid or extreme thresholds are never accepted', () => {
  assert.equal(isSafeRemoteThresholds(null), false);
  assert.equal(isSafeRemoteThresholds({ ...DEFAULT_REMOTE_THRESHOLDS, swipeMinPx: 10 }), false);
  assert.equal(isSafeRemoteThresholds({ ...DEFAULT_REMOTE_THRESHOLDS, stationaryMaxPx: 90 }), false);
  assert.equal(isSafeRemoteThresholds({ ...DEFAULT_REMOTE_THRESHOLDS, topRoundMinMs: 26 }), false);
  assert.equal(isSafeRemoteThresholds({ ...DEFAULT_REMOTE_THRESHOLDS, centerMaxMs: Number.NaN }), false);
});

test('without a saved profile, the original Samsung gesture thresholds still apply', () => {
  assert.equal(classifyRemoteGesture({ dx: 85, dy: 0, durationMs: 180 }), 'swipe');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 25 }), 'center');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 40 }), 'top-round');
});
