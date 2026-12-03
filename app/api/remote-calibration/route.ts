import { copy } from '../../../copy';
import { REMOTE_MODEL_ID } from '../../../lib/remote-calibration';
import {
  getCalibrationProfile, requireCalibrationAccess, saveCalibrationProfile,
  validDeviceId, validRemoteModelId,
} from '../../../lib/server/remote-calibration';
import { StoreError } from '../../../lib/server/store';
import { requireActiveUser } from '../../auth-session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await requireActiveUser();
    await requireCalibrationAccess(user);
    const url = new URL(request.url);
    const deviceId = url.searchParams.get('deviceId');
    const modelId = url.searchParams.get('modelId') ?? REMOTE_MODEL_ID;
    if (!validDeviceId(deviceId) || !validRemoteModelId(modelId)) {
      throw new StoreError(400, copy.errors.invalidCalibrationRequest);
    }
    return json({ profile: await getCalibrationProfile(user.userId, deviceId, modelId) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser();
    await requireCalibrationAccess(user);
    const body = await request.json() as Record<string, unknown>;
    if (!validDeviceId(body.deviceId) || !validRemoteModelId(body.modelId)) {
      throw new StoreError(400, copy.errors.invalidCalibrationRequest);
    }
    const profile = await saveCalibrationProfile(user.userId, body.deviceId, body.modelId, body.thresholds);
    return json({ profile });
  } catch (error) {
    return fail(error);
  }
}

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}

function fail(error: unknown) {
  if (error instanceof StoreError) return json({ error: error.message }, error.status);
  console.error(error);
  return json({ error: copy.errors.saveFailed }, 500);
}
