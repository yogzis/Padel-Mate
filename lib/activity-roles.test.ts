import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activityIsEnterable,
  activityIsPaused,
  assignRemoteTeam,
  canConfirmScore,
  closeOwnedOutcome,
  controllersOf,
  deviceControlsRemoteTeam,
  exclusiveReleaseKind,
  normalizeControllerIds,
  pruneRemoteAssignments,
  remoteTeamForDevice,
  setLogIsVisible,
  shouldShowLiveScoreboard,
  stripController,
  toggleControllerSelection,
} from './activity-roles';

test('null or empty controller JSON falls back to the owner', () => {
  assert.deepEqual(controllersOf(null, 'owner-1'), ['owner-1']);
  assert.deepEqual(controllersOf('[]', 'owner-1'), ['owner-1']);
  assert.deepEqual(controllersOf('not-json', 'owner-1'), ['owner-1']);
});

test('stored controller ids are kept, guests dropped, and capped at two', () => {
  assert.deepEqual(
    controllersOf(JSON.stringify(['a', 'b', 'c', 'guest:1']), 'owner-1'),
    ['a', 'b'],
  );
});

test('normalizeControllerIds requires 1-2 accepted registered players', () => {
  const accepted = ['owner-1', 'player-b'];
  assert.deepEqual(
    normalizeControllerIds(['owner-1'], accepted),
    { ok: true, controllerUserIds: ['owner-1'] },
  );
  assert.deepEqual(
    normalizeControllerIds(['owner-1', 'player-b'], accepted),
    { ok: true, controllerUserIds: ['owner-1', 'player-b'] },
  );
  assert.equal(normalizeControllerIds([], accepted).ok, false);
  assert.equal(normalizeControllerIds(['owner-1', 'player-b', 'player-c'], accepted).ok, false);
  assert.deepEqual(
    normalizeControllerIds(['player-c'], accepted),
    { ok: false, reason: 'not-accepted' },
  );
  assert.deepEqual(
    normalizeControllerIds(['guest:1'], accepted),
    { ok: false, reason: 'guest' },
  );
});

test('activity is paused when any registered member lacks consent', () => {
  assert.equal(activityIsPaused([]), false);
  assert.equal(activityIsPaused(['player-c']), true);
});

test('owner close is abandon during a live set and finish otherwise', () => {
  assert.equal(closeOwnedOutcome('live'), 'abandon');
  assert.equal(closeOwnedOutcome('set-setup'), 'finish');
  assert.equal(closeOwnedOutcome('ended'), 'finish');
});

test('only an active activity is enterable', () => {
  assert.equal(activityIsEnterable('active'), true);
  assert.equal(activityIsEnterable('completed'), false);
  assert.equal(activityIsEnterable('abandoned'), false);
});

test('abandoned set-log markers stay hidden; concluded sets stay visible', () => {
  assert.equal(setLogIsVisible('abandoned'), false);
  assert.equal(setLogIsVisible('normal'), true);
  assert.equal(setLogIsVisible('manual-partial'), true);
  assert.equal(setLogIsVisible('disregarded'), true);
});

test('exclusive join closes an owned activity and leaves a participated one', () => {
  assert.equal(exclusiveReleaseKind(true), 'close-owned');
  assert.equal(exclusiveReleaseKind(false), 'leave-as-participant');
});

test('removing the last controller restores the owner', () => {
  assert.deepEqual(stripController(['player-b'], 'player-b', 'owner-1'), ['owner-1']);
  assert.deepEqual(stripController(['owner-1', 'player-b'], 'player-b', 'owner-1'), ['owner-1']);
});

test('live scoreboard is only for a live set', () => {
  assert.equal(shouldShowLiveScoreboard({ phase: 'live' }), true);
  assert.equal(shouldShowLiveScoreboard({ phase: 'set-setup' }), false);
  assert.equal(shouldShowLiveScoreboard({ phase: 'ended' }), false);
});

test('controller toggle keeps at least one and at most two', () => {
  assert.equal(toggleControllerSelection(['owner-1'], 'owner-1'), null);
  assert.deepEqual(toggleControllerSelection(['owner-1'], 'player-b'), ['owner-1', 'player-b']);
  assert.equal(toggleControllerSelection(['owner-1', 'player-b'], 'player-c'), null);
  assert.deepEqual(toggleControllerSelection(['owner-1', 'player-b'], 'player-b'), ['owner-1']);
});

test('owner or scoring device can confirm an automatic game or set', () => {
  assert.equal(canConfirmScore(true, false), true);
  assert.equal(canConfirmScore(false, true), true);
  assert.equal(canConfirmScore(true, true), true);
  assert.equal(canConfirmScore(false, false), false);
});

test('remote team assignments enforce mutual exclusion, allow explicit takeover, and switch cleanly', () => {
  const phoneA = { userId: 'u1', deviceId: 'dev-a', deviceLabel: "Yoni's device" };
  const phoneB = { userId: 'u2', deviceId: 'dev-b', deviceLabel: "Dana's device" };

  const first = assignRemoteTeam(undefined, phoneA, 'red');
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(remoteTeamForDevice(first.assignments, 'dev-a', 'u1'), 'red');
  assert.equal(deviceControlsRemoteTeam(first.assignments, 'dev-a', 'u1', 'red'), true);
  assert.equal(deviceControlsRemoteTeam(first.assignments, 'dev-a', 'u1', 'blue'), false);

  // Phone B cannot claim Red without force
  const conflict = assignRemoteTeam(first.assignments, phoneB, 'red', false);
  assert.equal(conflict.ok, false);
  if (conflict.ok) return;
  assert.equal(conflict.holder.deviceId, 'dev-a');

  // Phone B can claim Blue
  const second = assignRemoteTeam(first.assignments, phoneB, 'blue');
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(remoteTeamForDevice(second.assignments, 'dev-b', 'u2'), 'blue');
  assert.equal(remoteTeamForDevice(second.assignments, 'dev-a', 'u1'), 'red');

  // Phone B can take over Red explicitly, automatically releasing its own Blue slot
  const takeover = assignRemoteTeam(second.assignments, phoneB, 'red', true);
  assert.equal(takeover.ok, true);
  if (!takeover.ok) return;
  assert.equal(takeover.assignments.blue, null);
  assert.equal(takeover.assignments.red?.deviceId, 'dev-b');

  // Turning off releases the calling phone's color
  const turnedOff = assignRemoteTeam(takeover.assignments, phoneB, null);
  assert.equal(turnedOff.ok, true);
  if (!turnedOff.ok) return;
  assert.equal(turnedOff.assignments.red, null);
});

test('pruning remote assignments clears removed controllers, leaving users, and released devices', () => {
  const assignments = {
    blue: { userId: 'u1', deviceId: 'dev-a', deviceLabel: "Yoni's device" },
    red: { userId: 'u2', deviceId: 'dev-b', deviceLabel: "Dana's device" },
  };

  const afterControllerRemoval = pruneRemoteAssignments(assignments, { allowedUserIds: ['u1'] });
  assert.equal(afterControllerRemoval.blue?.userId, 'u1');
  assert.equal(afterControllerRemoval.red, null);

  const afterDeviceRelease = pruneRemoteAssignments(assignments, { activeDeviceIds: ['dev-b'] });
  assert.equal(afterDeviceRelease.blue, null);
  assert.equal(afterDeviceRelease.red?.deviceId, 'dev-b');

  const afterLeave = pruneRemoteAssignments(assignments, { removeUserId: 'u1' });
  assert.equal(afterLeave.blue, null);
  assert.equal(afterLeave.red?.userId, 'u2');
});
