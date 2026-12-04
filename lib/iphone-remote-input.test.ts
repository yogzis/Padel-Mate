import assert from 'node:assert/strict';
import test from 'node:test';
import { listenForIphoneRemote, remotePlatform } from './iphone-remote-input';
import { resolveRemoteCommand, type RemoteGesture } from './remote-input';
import fixture from './test-fixtures/iphone-remote.json';

function harness(callback?: (gesture: RemoteGesture) => void) {
  const handlers = new Map<string, Set<(e: unknown) => void>>();
  let time = 0;
  const gestures: RemoteGesture[] = [];
  const target = {
    addEventListener(type: string, fn: (e: unknown) => void) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (e: unknown) => void) { handlers.get(type)?.delete(fn); },
  } as unknown as Window;
  const dispose = listenForIphoneRemote(target, g => { gestures.push(g); callback?.(g); }, () => time);
  function send(type: string, details: object = {}, at = time) {
    time = at;
    const e = { isTrusted: true, isPrimary: true, cancelable: true, prevented: false, stopped: false,
      preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, ...details };
    handlers.get(type)?.forEach(fn => fn(e));
    return e;
  }
  return { send, dispose, gestures };
}
const center = { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 100, width: 84.4, height: 84.4 };
const wheel = { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false };

test('platform routing identifies iPhone, Android, and leaves iPad/desktop on legacy handling', () => {
  assert.equal(remotePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 26_3_1) CriOS/147'), 'iphone');
  assert.equal(remotePlatform('Mozilla/5.0 (Linux; Android 15) Chrome/140'), 'android');
  for (const ua of ['', 'Macintosh', 'iPad', 'Windows NT']) assert.equal(remotePlatform(ua), 'other');
});

test('real simulator replay: 13 wheel bursts, 9 Centers, ordinary taps/swipes ignored', () => {
  const h = harness();
  for (const e of fixture.events) h.send(e.type, e.details, e.at);
  assert.equal(h.gestures.filter(g => g === 'swipe').length, fixture.expectedArrows);
  assert.equal(h.gestures.filter(g => g === 'center').length, fixture.expectedCenters);
});

test('Center over controls blocks compatibility click; real touch clears guard', () => {
  const h = harness();
  assert.equal(h.send('pointerdown', center).prevented, true);
  assert.equal(h.send('touchstart', { touches: [{}] }).prevented, true);
  h.send('pointerup', center, 100);
  assert.equal(h.send('click', center, 140).stopped, true);
  assert.equal(h.send('click', { clientX: 500, clientY: 500, pointerId: 2 }, 150).stopped, false);
  assert.equal(h.send('pointerdown', { ...center, width: 48.58, height: 48.58 }, 160).prevented, false);
  assert.equal(h.send('click', center, 200).stopped, false);
  assert.deepEqual(h.gestures, ['center']);
});

test('movement, long hold, cancel, multitouch, and untrusted events cannot undo', () => {
  for (const scenario of ['move', 'hold', 'cancel', 'multi', 'untrusted']) {
    const h = harness();
    h.send('pointerdown', { ...center, isTrusted: scenario !== 'untrusted' });
    if (scenario === 'move') h.send('pointermove', { ...center, clientX: 150 }, 50);
    if (scenario === 'cancel') h.send('pointercancel', center, 50);
    if (scenario === 'multi') h.send('touchstart', { touches: [{}, {}] }, 50);
    h.send('pointerup', center, scenario === 'hold' ? 500 : 100);
    assert.deepEqual(h.gestures, [], scenario);
  }
});

test('wheel tail cannot re-dispatch across busy or confirmation transitions', () => {
  let busy = true, pending = false, ready = false;
  const commands: unknown[] = [];
  const h = harness(g => {
    if (!busy) commands.push(resolveRemoteCommand({ gesture: g, team: 'blue', hasPendingConfirmation: pending, confirmReady: ready }));
  });
  h.send('wheel', wheel, 0); // Consumed even though busy.
  busy = false;
  h.send('wheel', wheel, 100);
  assert.deepEqual(commands, []);
  h.send('wheel', wheel, 400);
  assert.deepEqual(commands, [{ kind: 'point', team: 'blue' }]);
  pending = true;
  h.send('wheel', wheel, 450);
  h.send('wheel', wheel, 800); // Fresh burst rejected during grace.
  ready = true;
  h.send('wheel', wheel, 900);
  assert.equal(commands.length, 2);
  assert.equal(commands[1], null);
  h.send('wheel', wheel, 1200);
  assert.deepEqual(commands[2], { kind: 'confirm' });
});

test('zoom/untrusted wheel ignored, cleanup and blur reset listener state', () => {
  const h = harness();
  assert.equal(h.send('wheel', { ...wheel, ctrlKey: true }).prevented, false);
  h.send('wheel', { ...wheel, isTrusted: false });
  h.send('wheel', { ...wheel, deltaMode: 1 });
  assert.deepEqual(h.gestures, []);
  h.send('pointerdown', center);
  h.send('blur');
  h.send('pointerup', center, 100);
  assert.deepEqual(h.gestures, []);
  h.dispose();
  assert.equal(h.send('wheel', wheel, 500).prevented, false);
  assert.deepEqual(h.gestures, []);
});
