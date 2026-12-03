import PadelApp from '../components/padel-app';
import { canUseRemoteDiagnostics } from '../lib/server/remote-diagnostics-access';
import { requireAppUser } from './auth-session';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await requireAppUser();
  const hasDiagnosticsAccess = !user.isSuspended && await canUseRemoteDiagnostics(user);
  return (
    <PadelApp canUseRemoteDiagnostics={hasDiagnosticsAccess}
      initialUser={{
        id: user.userId,
        displayName: user.displayName,
        email: user.email,
        isAdmin: user.isAdmin,
      }}
    />
  );
}
