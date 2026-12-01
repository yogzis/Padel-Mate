import type {
  LiveActivityState,
  RemoteAssignments,
  RemoteBinding,
  SetLogEntry,
  TeamId,
} from './domain';
import { EMPTY_REMOTE_ASSIGNMENTS } from './domain';
import { isGuestSlot } from './player-identity';

export const MIN_SCORE_CONTROLLERS = 1;
export const MAX_SCORE_CONTROLLERS = 2;

export type CloseOwnedOutcome = 'abandon' | 'finish';
export type ExclusiveReleaseKind = 'close-owned' | 'leave-as-participant';
export type ControllerNormalizeResult =
  | { ok: true; controllerUserIds: string[] }
  | { ok: false; reason: 'count' | 'not-accepted' | 'guest' };

export function parseControllerUserIds(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const raw = JSON.parse(value) as unknown;
    if (!Array.isArray(raw)) return [];
    const unique: string[] = [];
    for (const item of raw) {
      if (typeof item !== 'string' || item.length === 0 || isGuestSlot(item)) continue;
      if (!unique.includes(item)) unique.push(item);
      if (unique.length === MAX_SCORE_CONTROLLERS) break;
    }
    return unique;
  } catch {
    return [];
  }
}

export function controllersOf(
  controllerUserIdsJson: string | null | undefined,
  ownerUserId: string,
): string[] {
  const parsed = parseControllerUserIds(controllerUserIdsJson);
  return parsed.length > 0 ? parsed : [ownerUserId];
}

export function normalizeControllerIds(
  ids: readonly unknown[],
  acceptedPlayerIds: readonly string[],
): ControllerNormalizeResult {
  const unique: string[] = [];
  for (const item of ids) {
    if (typeof item !== 'string' || item.length === 0) continue;
    if (isGuestSlot(item)) return { ok: false, reason: 'guest' };
    if (!unique.includes(item)) unique.push(item);
  }
  if (unique.length < MIN_SCORE_CONTROLLERS || unique.length > MAX_SCORE_CONTROLLERS) {
    return { ok: false, reason: 'count' };
  }
  if (unique.some((id) => !acceptedPlayerIds.includes(id))) {
    return { ok: false, reason: 'not-accepted' };
  }
  return { ok: true, controllerUserIds: unique };
}

export function activityIsPaused(pendingPlayerIds: readonly string[]): boolean {
  return pendingPlayerIds.length > 0;
}

export function closeOwnedOutcome(phase: LiveActivityState['phase']): CloseOwnedOutcome {
  return phase === 'live' ? 'abandon' : 'finish';
}

export function activityIsEnterable(status: string): status is 'active' {
  return status === 'active';
}

export function setLogIsVisible(conclusionType: SetLogEntry['conclusionType']): boolean {
  return conclusionType !== 'abandoned';
}

export function exclusiveReleaseKind(isOwner: boolean): ExclusiveReleaseKind {
  return isOwner ? 'close-owned' : 'leave-as-participant';
}

export function stripController(
  controllerUserIds: readonly string[],
  leavingUserId: string,
  ownerUserId: string,
): string[] {
  const remaining = controllerUserIds.filter((id) => id !== leavingUserId);
  return remaining.length > 0 ? remaining : [ownerUserId];
}

export function toggleControllerSelection(
  current: readonly string[],
  playerId: string,
): string[] | null {
  const selected = new Set(current);
  if (selected.has(playerId)) {
    if (selected.size <= MIN_SCORE_CONTROLLERS) return null;
    selected.delete(playerId);
  } else {
    if (selected.size >= MAX_SCORE_CONTROLLERS) return null;
    selected.add(playerId);
  }
  return [...selected];
}

export function shouldShowLiveScoreboard(options: {
  phase: LiveActivityState['phase'];
}): boolean {
  return options.phase === 'live';
}

export function canConfirmScore(isOwner: boolean, isController: boolean): boolean {
  return isOwner || isController;
}

export type AssignRemoteTeamResult =
  | { ok: true; assignments: RemoteAssignments }
  | { ok: false; holder: RemoteBinding };

export function normalizeRemoteAssignments(
  assignments: RemoteAssignments | null | undefined,
): RemoteAssignments {
  return {
    blue: isValidRemoteBinding(assignments?.blue) ? assignments.blue : null,
    red: isValidRemoteBinding(assignments?.red) ? assignments.red : null,
  };
}

export function remoteTeamForDevice(
  assignments: RemoteAssignments | null | undefined,
  deviceId: string,
  userId?: string,
): TeamId | null {
  if (!deviceId) return null;
  const normalized = normalizeRemoteAssignments(assignments);
  if (matchesRemoteBinding(normalized.blue, deviceId, userId)) return 'blue';
  if (matchesRemoteBinding(normalized.red, deviceId, userId)) return 'red';
  return null;
}

export function deviceControlsRemoteTeam(
  assignments: RemoteAssignments | null | undefined,
  deviceId: string,
  userId: string,
  team: TeamId,
): boolean {
  const normalized = normalizeRemoteAssignments(assignments);
  return matchesRemoteBinding(normalized[team], deviceId, userId);
}

export function assignRemoteTeam(
  current: RemoteAssignments | null | undefined,
  binding: RemoteBinding,
  team: TeamId | null,
  force = false,
): AssignRemoteTeamResult {
  const normalized = normalizeRemoteAssignments(current);
  const cleared: RemoteAssignments = {
    blue: normalized.blue?.deviceId === binding.deviceId ? null : normalized.blue,
    red: normalized.red?.deviceId === binding.deviceId ? null : normalized.red,
  };

  if (team === null) {
    return { ok: true, assignments: cleared };
  }

  const existingHolder = cleared[team];
  if (existingHolder && !force) {
    return { ok: false, holder: existingHolder };
  }

  return {
    ok: true,
    assignments: {
      ...cleared,
      [team]: binding,
    },
  };
}

export function pruneRemoteAssignments(
  current: RemoteAssignments | null | undefined,
  options: {
    allowedUserIds?: readonly string[];
    activeDeviceIds?: readonly string[];
    removeUserId?: string;
    removeDeviceId?: string;
  },
): RemoteAssignments {
  const normalized = normalizeRemoteAssignments(current);
  const shouldKeep = (binding: RemoteBinding | null): RemoteBinding | null => {
    if (!binding) return null;
    if (options.removeUserId && binding.userId === options.removeUserId) return null;
    if (options.removeDeviceId && binding.deviceId === options.removeDeviceId) return null;
    if (options.allowedUserIds && !options.allowedUserIds.includes(binding.userId)) return null;
    if (options.activeDeviceIds && !options.activeDeviceIds.includes(binding.deviceId)) return null;
    return binding;
  };

  const blue = shouldKeep(normalized.blue);
  const red = shouldKeep(normalized.red);
  if (blue === null && red === null) return EMPTY_REMOTE_ASSIGNMENTS;
  return { blue, red };
}

function isValidRemoteBinding(value: unknown): value is RemoteBinding {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<RemoteBinding>;
  return (
    typeof candidate.userId === 'string'
    && candidate.userId.length > 0
    && typeof candidate.deviceId === 'string'
    && candidate.deviceId.length > 0
    && typeof candidate.deviceLabel === 'string'
  );
}

function matchesRemoteBinding(
  binding: RemoteBinding | null,
  deviceId: string,
  userId?: string,
): boolean {
  if (!binding) return false;
  if (binding.deviceId !== deviceId) return false;
  if (userId !== undefined && binding.userId !== userId) return false;
  return true;
}
