import { headers } from 'next/headers';
import { auth } from '../auth';
import { isAdminEmail } from '../admin-access';
import { listRemoteDiagnosticsGrants } from './remote-diagnostics-access';

const MAX_USERS_LISTED = 200;

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  isSuspended: boolean;
  suspendedReason: string | null;
  suspendedUntil: string | null;
  canUseRemoteDiagnostics: boolean;
};

/** Callers are responsible for authorising the request first. */
export async function listAdminUsers(): Promise<AdminUserRow[]> {
  const { users } = await auth.api.listUsers({
    headers: await headers(),
    query: { limit: MAX_USERS_LISTED, sortBy: 'createdAt', sortDirection: 'desc' },
  });

  const grants = await listRemoteDiagnosticsGrants();
  return users.map((user) => toAdminUserRow(user, grants));
}

function toAdminUserRow(user: {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  banned?: boolean | null;
  banReason?: string | null;
  banExpires?: Date | null;
}, grants: Set<string>): AdminUserRow {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? null,
    isSuspended: Boolean(user.banned),
    suspendedReason: user.banReason ?? null,
    suspendedUntil: user.banExpires ? user.banExpires.toISOString() : null,
    canUseRemoteDiagnostics: (isAdminEmail(user.email) && user.role === 'admin') || grants.has(user.id),
  };
}
