import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyRemoteGesture, resolveRemoteCommand, shouldSuppressRemoteClick } from './remote-input';

test('directional pen swipes in any axis classify as swipe', () => {
  assert.equal(classifyRemoteGesture({ dx: 0, dy: -366, durationMs: 164 }), 'swipe');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 366, durationMs: 160 }), 'swipe');
  assert.equal(classifyRemoteGesture({ dx: -244, dy: 0, durationMs: 158 }), 'swipe');
  assert.equal(classifyRemoteGesture({ dx: 325, dy: 0, durationMs: 205 }), 'swipe');
  assert.equal(classifyRemoteGesture({ dx: 85, dy: 0, durationMs: 150 }), 'swipe');
});

test('short stationary pen taps classify as center', () => {
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 8.1 }), 'center');
  assert.equal(classifyRemoteGesture({ dx: 1, dy: 2, durationMs: 17.7 }), 'center');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 25 }), 'center');
});

test('longer stationary pen taps classify as top-round', () => {
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 40 }), 'top-round');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 1, durationMs: 62 }), 'top-round');
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 120 }), 'top-round');
});

test('ambiguous durations, intermediate displacements, and invalid numbers are ignored', () => {
  // 25-40 ms ambiguity gap must never trigger Undo or Point
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 26 }), null);
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 35 }), null);
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 39.9 }), null);
  // Above Top Round ceiling
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: 121 }), null);
  // Between stationary (< 25 px) and swipe (>= 85 px)
  assert.equal(classifyRemoteGesture({ dx: 40, dy: 0, durationMs: 15 }), null);
  assert.equal(classifyRemoteGesture({ dx: 25, dy: 0, durationMs: 55 }), null);
  // Invalid values
  assert.equal(classifyRemoteGesture({ dx: Number.NaN, dy: 0, durationMs: 15 }), null);
  assert.equal(classifyRemoteGesture({ dx: 0, dy: 0, durationMs: -5 }), null);
});

test('normal play maps directional swipes to points, center to team-scoped undo, and Top Round to nothing', () => {
  assert.deepEqual(
    resolveRemoteCommand({
      gesture: 'swipe',
      team: 'blue',
      hasPendingConfirmation: false,
      confirmReady: false,
    }),
    { kind: 'point', team: 'blue' },
  );
  assert.deepEqual(
    resolveRemoteCommand({
      gesture: 'center',
      team: 'red',
      hasPendingConfirmation: false,
      confirmReady: false,
    }),
    { kind: 'undo', team: 'red' },
  );
  assert.equal(
    resolveRemoteCommand({
      gesture: 'top-round',
      team: 'red',
      hasPendingConfirmation: false,
      confirmReady: false,
    }),
    null,
  );
});

test('pending game/set confirmation: center cancels, arrows confirm after grace, Top Round is ignored', () => {
  for (const confirmReady of [false, true]) {
    assert.deepEqual(
      resolveRemoteCommand({
        gesture: 'center',
        team: 'blue',
        hasPendingConfirmation: true,
        confirmReady,
      }),
      { kind: 'cancel' },
    );
    assert.equal(
      resolveRemoteCommand({
        gesture: 'top-round',
        team: 'red',
        hasPendingConfirmation: true,
        confirmReady,
      }),
      null,
    );
  }

  assert.equal(
    resolveRemoteCommand({
      gesture: 'swipe',
      team: 'blue',
      hasPendingConfirmation: true,
      confirmReady: false,
    }),
    null,
  );
  assert.deepEqual(
    resolveRemoteCommand({
      gesture: 'swipe',
      team: 'blue',
      hasPendingConfirmation: true,
      confirmReady: true,
    }),
    { kind: 'confirm' },
  );
  assert.equal(
    resolveRemoteCommand({
      gesture: null,
      team: 'blue',
      hasPendingConfirmation: false,
      confirmReady: false,
    }),
    null,
  );
});


test('remote click suppression only blocks pen-originated synthetic clicks', () => {
  assert.equal(shouldSuppressRemoteClick('pen', true, true), true);
  assert.equal(shouldSuppressRemoteClick('pen', true, false), true);
  assert.equal(shouldSuppressRemoteClick(undefined, true, true), true);
  assert.equal(shouldSuppressRemoteClick(undefined, true, false), false);
  assert.equal(shouldSuppressRemoteClick('touch', true, true), false);
  assert.equal(shouldSuppressRemoteClick('mouse', true, true), false);
  assert.equal(shouldSuppressRemoteClick('pen', false, true), false);
});
