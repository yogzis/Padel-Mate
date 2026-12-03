import { redirect } from 'next/navigation';
import RemoteCalibrationScreen from '../../components/remote-calibration-screen';
import { canCalibrateRemote } from '../../lib/server/remote-calibration';
import { requireAppUser } from '../auth-session';

export const dynamic = 'force-dynamic';

export default async function RemoteCalibrationPage() {
  const user = await requireAppUser();
  if (user.isSuspended || !await canCalibrateRemote(user)) redirect('/');
  return <RemoteCalibrationScreen />;
}
