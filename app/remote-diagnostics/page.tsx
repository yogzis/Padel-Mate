import { redirect } from 'next/navigation';
import RemoteDiagnosticsScreen from '../../components/remote-diagnostics-screen';
import { canUseRemoteDiagnostics } from '../../lib/server/remote-diagnostics-access';
import { requireAppUser } from '../auth-session';

export const dynamic = 'force-dynamic';

export default async function RemoteDiagnosticsPage() {
  const user = await requireAppUser();
  if (user.isSuspended || !await canUseRemoteDiagnostics(user)) redirect('/');
  return <RemoteDiagnosticsScreen />;
}
