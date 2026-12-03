import { and, eq } from 'drizzle-orm';
import { getDb } from '../../db';
import { remoteCalibrationGrants, remoteCalibrationProfiles } from '../../db/schema';
import { copy } from '../../copy';
import type { AppUser } from '../../app/auth-session';
import { isSafeRemoteThresholds, REMOTE_MODEL_ID } from '../remote-calibration';
import type { RemoteGestureThresholds } from '../remote-input';
import { StoreError } from './store';

export function validDeviceId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9._:-]{4,100}$/.test(value);
}

export function validRemoteModelId(value: unknown): value is string {
  return value === REMOTE_MODEL_ID;
}

export async function canCalibrateRemote(user: AppUser): Promise<boolean> {
  if (user.isAdmin) return true;
  const rows = await getDb().select({ userId: remoteCalibrationGrants.userId })
    .from(remoteCalibrationGrants).where(eq(remoteCalibrationGrants.userId, user.userId)).limit(1);
  return rows.length > 0;
}

export async function requireCalibrationAccess(user: AppUser): Promise<void> {
  if (!await canCalibrateRemote(user)) throw new StoreError(403, copy.errors.calibrationPermissionRequired);
}

export async function listCalibrationGrants(): Promise<Set<string>> {
  const rows = await getDb().select({ userId: remoteCalibrationGrants.userId }).from(remoteCalibrationGrants);
  return new Set(rows.map((row) => row.userId));
}

export async function setCalibrationGrant(
  userId: string,
  granted: boolean,
  grantedByUserId: string,
): Promise<void> {
  const db = getDb();
  if (!granted) {
    await db.delete(remoteCalibrationGrants).where(eq(remoteCalibrationGrants.userId, userId));
    return;
  }
  await db.insert(remoteCalibrationGrants).values({
    userId, grantedByUserId, updatedAt: new Date().toISOString(),
  }).onConflictDoUpdate({
    target: remoteCalibrationGrants.userId,
    set: { grantedByUserId, updatedAt: new Date().toISOString() },
  });
}

export async function getCalibrationProfile(
  userId: string, deviceId: string, modelId: string,
): Promise<RemoteGestureThresholds | null> {
  const rows = await getDb().select({ thresholdsJson: remoteCalibrationProfiles.thresholdsJson })
    .from(remoteCalibrationProfiles).where(and(
      eq(remoteCalibrationProfiles.userId, userId),
      eq(remoteCalibrationProfiles.deviceId, deviceId),
      eq(remoteCalibrationProfiles.modelId, modelId),
    )).limit(1);
  if (!rows.length) return null;
  try {
    const parsed: unknown = JSON.parse(rows[0].thresholdsJson);
    return isSafeRemoteThresholds(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveCalibrationProfile(
  userId: string, deviceId: string, modelId: string, value: unknown,
): Promise<RemoteGestureThresholds> {
  if (!isSafeRemoteThresholds(value)) throw new StoreError(400, copy.errors.invalidCalibration);
  const now = new Date().toISOString();
  const thresholdsJson = JSON.stringify(value);
  await getDb().insert(remoteCalibrationProfiles).values({
    userId, deviceId, modelId, thresholdsJson, createdAt: now, updatedAt: now,
  }).onConflictDoUpdate({
    target: [
      remoteCalibrationProfiles.userId,
      remoteCalibrationProfiles.deviceId,
      remoteCalibrationProfiles.modelId,
    ],
    set: { thresholdsJson, updatedAt: now },
  });
  return value;
}
