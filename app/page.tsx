import PadelApp from '../components/padel-app';
import { canCalibrateRemote } from '../lib/server/remote-calibration';
import { requireAppUser } from './auth-session';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await requireAppUser();
  const hasCalibrationAccess = !user.isSuspended && await canCalibrateRemote(user);
  return (
    <PadelApp canCalibrateRemote={hasCalibrationAccess}
      initialUser={{
        id: user.userId,
        displayName: user.displayName,
        email: user.email,
        isAdmin: user.isAdmin,
      }}
    />
  );
}
