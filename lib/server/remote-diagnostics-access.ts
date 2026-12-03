import { eq } from 'drizzle-orm';
import { getDb } from '../../db';
import { remoteCalibrationGrants } from '../../db/schema';
import { copy } from '../../copy';
import type { AppUser } from '../../app/auth-session';
import { StoreError } from './store';

// Reuse existing grants without modifying or deleting production D1 records.
export async function canUseRemoteDiagnostics(user: AppUser): Promise<boolean> {
  if (user.isAdmin) return true;
  const rows = await getDb().select({ userId: remoteCalibrationGrants.userId })
    .from(remoteCalibrationGrants).where(eq(remoteCalibrationGrants.userId, user.userId)).limit(1);
  return rows.length > 0;
}

export async function requireRemoteDiagnosticsAccess(user: AppUser): Promise<void> {
  if (!await canUseRemoteDiagnostics(user)) {
    throw new StoreError(403, copy.errors.remoteDiagnosticsPermissionRequired);
  }
}

export async function listRemoteDiagnosticsGrants(): Promise<Set<string>> {
  const rows = await getDb().select({ userId: remoteCalibrationGrants.userId })
    .from(remoteCalibrationGrants);
  return new Set(rows.map((row) => row.userId));
}

export async function setRemoteDiagnosticsGrant(
  userId: string, granted: boolean, grantedByUserId: string,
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
